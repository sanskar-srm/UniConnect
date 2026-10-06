import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { api } from '../lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '../lib/config';
import { queryKeys } from '../lib/queryClient';
import type {
  CreatePostInput,
  DepartmentFilter,
  FeedFrom,
  Paginated,
  Post,
  PostCategory,
  PostSection,
  PostType,
} from '../types';

const PAGE_SIZE = 15;

export interface FeedFilters {
  category?: PostCategory | null;
  type?: PostType | null;
  authorId?: string | null;
  /** ranked (default for the home feed): upranks lift posts. latest: newest first (profiles). */
  sort?: 'ranked' | 'latest';
  /**
   * A half of the home page, or ALL (both halves, every post type - profiles). Omitted: the
   * pre-sections behaviour (legacy post types only).
   */
  section?: PostSection | 'ALL' | null;
  /** UniLearn only. */
  department?: DepartmentFilter | null;
  /** 'connections': only posts by the viewer's connections. */
  from?: FeedFrom | null;
  /** Disable polling on screens that are not the live feed. */
  live?: boolean;
  /** Disable the query entirely (e.g. a home tab that has not been opened yet). */
  enabled?: boolean;
}

/**
 * Cursor-paginated feed. Filters and sort go to the server, so every page is already
 * filtered and ordered - nothing is downloaded just to be hidden. The keyset cursor keeps
 * pages stable while new posts land at the head of the feed.
 */
export function useFeed({
  category = null,
  type = null,
  authorId = null,
  sort,
  section = null,
  department = null,
  from = null,
  live = true,
  enabled = true,
}: FeedFilters = {}) {
  const order = sort ?? (authorId ? 'latest' : 'ranked');
  const dept = section === 'UNILEARN' ? department : null;
  const query = useInfiniteQuery({
    queryKey: queryKeys.feed(category, authorId, type, order, section, dept, from),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api.listPosts({
        limit: PAGE_SIZE,
        cursor: pageParam,
        category,
        type,
        authorId,
        sort: order,
        section,
        department: dept,
        from,
      }),
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
    refetchInterval: live && enabled ? LIVE_REFRESH_INTERVAL_MS : false,
    enabled,
  });

  // A post upranked while someone scrolls can move between pages; show it once.
  const posts = useMemo<Post[]>(() => {
    const seen = new Set<string>();
    const all: Post[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const post of page.data) {
        if (seen.has(post.id)) continue;
        seen.add(post.id);
        all.push(post);
      }
    }
    return all;
  }, [query.data]);

  return { ...query, posts };
}

/** Applies a change to one post wherever it is cached: every feed variant and its detail. */
export function patchPost(queryClient: QueryClient, postId: string, patch: (post: Post) => Post) {
  queryClient.setQueriesData<InfiniteData<Paginated<Post>>>({ queryKey: ['feed'] }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            data: page.data.map((post) => (post.id === postId ? patch(post) : post)),
          })),
        }
      : data,
  );
  queryClient.setQueryData<Post>(queryKeys.post(postId), (post) => (post ? patch(post) : post));
}

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreatePostInput) => api.createPost(input),
    onSuccess: () => {
      // Every filter and the profile feeds can now be stale.
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) => api.deletePost(postId),
    onSuccess: (_result, postId) => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.allNotifications });
      queryClient.removeQueries({ queryKey: queryKeys.post(postId) });
    },
  });
}

/**
 * An admin removing someone else's post (same DELETE endpoint; the server decides). The post
 * stays in every feed as a "Deleted by Admin" tombstone, so the caches are refetched rather
 * than the post dropped.
 */
export function useRemovePostAsAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) => api.deletePost(postId),
    onSettled: (_result, _error, postId) => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.comments(postId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.allNotifications });
    },
  });
}

// ------------------------------------------------------------------ likes and upranks

type Reaction = 'like' | 'uprank';

interface PendingReaction {
  /** What the user last asked for. */
  desired: boolean;
  inFlight: boolean;
}

/** One entry per (reaction, post) while requests are outstanding. */
const pendingReactions = new Map<string, PendingReaction>();

function withReaction(post: Post, reaction: Reaction, on: boolean, count?: number): Post {
  const current = reaction === 'like' ? post.viewer.liked : post.viewer.upranked;
  const currentCount = reaction === 'like' ? post.likeCount : post.uprankCount;
  const nextCount = count ?? Math.max(0, currentCount + (on === current ? 0 : on ? 1 : -1));
  return reaction === 'like'
    ? { ...post, likeCount: nextCount, viewer: { ...post.viewer, liked: on } }
    : { ...post, uprankCount: nextCount, viewer: { ...post.viewer, upranked: on } };
}

/**
 * Like / uprank toggles. The UI flips at once; the server is the source of truth. Rapid
 * taps never race: each post has at most one request in flight, and when it returns, a
 * newer tap that disagrees sends one more. The server calls are idempotent (PUT sets,
 * DELETE clears), so the final state is always the last tap, and the count shown is the
 * server's. A failure puts the post back to what the server says.
 */
export function usePostReaction(reaction: Reaction) {
  const queryClient = useQueryClient();

  /**
   * Toggles by default. `set` forces a state instead - double-tap passes `true`, so it can only
   * ever like; when the post is already in that state nothing is sent at all.
   */
  return useCallback(
    (post: Post, set?: boolean) => {
      const key = `${reaction}:${post.id}`;
      const pending = pendingReactions.get(key);
      const current = pending ? pending.desired : reaction === 'like' ? post.viewer.liked : post.viewer.upranked;
      const desired = set ?? !current;
      if (set !== undefined && set === current) return;
      patchPost(queryClient, post.id, (cached) => withReaction(cached, reaction, desired));

      const entry = pendingReactions.get(key) ?? { desired, inFlight: false };
      entry.desired = desired;
      pendingReactions.set(key, entry);
      if (entry.inFlight) return;

      entry.inFlight = true;
      void (async () => {
        try {
          for (;;) {
            const target = entry.desired;
            const result =
              reaction === 'like'
                ? await api.setLike(post.id, target).then((r) => ({ on: r.liked, count: r.likeCount }))
                : await api.setUprank(post.id, target).then((r) => ({ on: r.upranked, count: r.uprankCount }));
            if (entry.desired === target) {
              patchPost(queryClient, post.id, (cached) => withReaction(cached, reaction, result.on, result.count));
              break;
            }
          }
        } catch {
          void queryClient.invalidateQueries({ queryKey: ['feed'] });
          void queryClient.invalidateQueries({ queryKey: queryKeys.post(post.id) });
        } finally {
          pendingReactions.delete(key);
        }
      })();
    },
    [queryClient, reaction],
  );
}

// -------------------------------------------------------------------- polls and quizzes

/** Vote on a poll. The response is the post with results visible; it replaces the cached copy. */
export function useVotePoll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, optionId }: { postId: string; optionId: string }) => api.votePoll(postId, optionId),
    onSuccess: (post) => patchPost(queryClient, post.id, () => post),
    // Already voted elsewhere, or the poll is gone: show what the server has.
    onError: (_error, { postId }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

/** Answer a quiz. The server decides whether it was right and only then reveals the answer. */
export function useAnswerQuiz() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, optionId }: { postId: string; optionId: string }) => api.answerQuiz(postId, optionId),
    onSuccess: (post) => patchPost(queryClient, post.id, () => post),
    onError: (_error, { postId }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

// ------------------------------------------------------- meetups, teams and hackathons

/** Every call here returns the updated post, which replaces the cached copy everywhere. */
function usePostMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<Post>, postIdOf: (v: TVariables) => string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (post) => patchPost(queryClient, post.id, () => post),
    // Someone else took the last place, the post closed...: show what the server has now.
    onError: (_error, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postIdOf(variables)) });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });
}

/** Meetup "I'm in" / leave; on a team or hackathon post, `joined: false` leaves the team. */
export function useParticipation() {
  return usePostMutation(
    ({ postId, joined }: { postId: string; joined: boolean }) => api.setParticipation(postId, joined),
    (v) => v.postId,
  );
}

export function useClosePost() {
  return usePostMutation((postId: string) => api.closePost(postId), (postId) => postId);
}

export function useRequestToJoin() {
  return usePostMutation(
    ({ postId, message, skills }: { postId: string; message: string; skills: string[] }) =>
      api.requestToJoin(postId, { message, skills }),
    (v) => v.postId,
  );
}

export function useWithdrawJoinRequest() {
  return usePostMutation((postId: string) => api.withdrawJoinRequest(postId), (postId) => postId);
}

/** The author's list of requests for one team / hackathon post. */
export function useJoinRequests(postId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.joinRequests(postId ?? ''),
    queryFn: () => api.listJoinRequests(postId!),
    enabled: !!postId,
  });
}

export function useAnswerJoinRequest(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, accept }: { requestId: string; accept: boolean }) =>
      api.answerJoinRequest(requestId, accept),
    onSuccess: ({ requests, post }) => {
      queryClient.setQueryData(queryKeys.joinRequests(postId), requests);
      patchPost(queryClient, post.id, () => post);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.joinRequests(postId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(postId) });
    },
  });
}
