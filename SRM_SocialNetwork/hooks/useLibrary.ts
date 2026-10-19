import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '../lib/api';
import { queryKeys } from '../lib/queryClient';
import type {
  AcademicFilter,
  LibraryCounts,
  LibraryDocument,
  LibraryKind,
  LibraryPage,
  LibrarySource,
  LibraryUploadInput,
  SemesterFilter,
} from '../types';

const PAGE_SIZE = 20;

const EMPTY_COUNTS: LibraryCounts = {
  total: 0,
  unlabelled: 0,
  bySemester: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0 },
  byDepartment: {},
  unlabelledDepartment: 0,
  byCourse: {},
};

/** The filters live in the query key, so each one keeps its own cached pages. */
function keyPart(value: SemesterFilter | AcademicFilter): string {
  return value === null ? 'all' : String(value);
}

/**
 * One shelf of UniLearn's library (Notes or PYQs), filtered by semester, department and
 * course, and searched by text. Every filter is applied by the server, so nothing is
 * downloaded only to be hidden.
 *
 * `counts` are facets: each filter's numbers leave that filter out and apply the others, so the
 * semester chips count within the department you are already in - including how many documents
 * name nothing at all.
 */
export function useLibrary({
  kind,
  semester,
  department,
  course,
  search,
}: {
  kind: LibraryKind;
  semester: SemesterFilter;
  department: AcademicFilter;
  course: AcademicFilter;
  search: string;
}) {
  const q = search.trim();
  const query = useInfiniteQuery({
    queryKey: queryKeys.libraryDocuments(kind, keyPart(semester), keyPart(department), keyPart(course), q),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api.listLibrary({
        kind,
        semester,
        department,
        course,
        q: q.length > 0 ? q : null,
        limit: PAGE_SIZE,
        cursor: pageParam,
      }),
    getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
    // Study material changes by the week, not by the minute; and it is read over mobile data.
    staleTime: 5 * 60_000,
  });

  const documents = useMemo<LibraryDocument[]>(() => {
    const seen = new Set<string>();
    const all: LibraryDocument[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const document of page.data) {
        const key = `${document.source}:${document.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        all.push(document);
      }
    }
    return all;
  }, [query.data]);

  // The counts come with every page and are the same in each; the first is enough.
  const counts = query.data?.pages[0]?.counts ?? EMPTY_COUNTS;

  return { ...query, documents, counts };
}

/**
 * Your own uploads, both shelves at once - what "Your uploads" shows on the profile screen.
 *
 * Under the `library` query prefix on purpose: taking an upload down already invalidates that
 * prefix, so this list empties itself without `useRemoveUpload` having to know it exists.
 */
export function useMyUploads(enabled = true) {
  return useQuery({
    queryKey: queryKeys.libraryMyUploads,
    queryFn: () => api.listMyLibraryUploads(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** The departments and courses the filters offer, and whether uploading is switched on. */
export function useLibraryMeta() {
  return useQuery({
    queryKey: queryKeys.libraryMeta,
    queryFn: () => api.getLibraryMeta(),
    // A department list changes about once a year.
    staleTime: 60 * 60_000,
  });
}

/**
 * One document on its own - what a shared link opens. The shelf is not consulted: a link may
 * be opened by somebody who has never scrolled to that document, or straight from a cold
 * start, so the document is always fetched by id.
 */
export function useLibraryDocument(source: LibrarySource | null, id: string | null) {
  return useQuery({
    queryKey: queryKeys.libraryDocument(source ?? 'none', id ?? 'none'),
    queryFn: () => api.getLibraryDocument(source!, id!),
    enabled: source !== null && id !== null,
    // A shared link is usually opened once; don't re-fetch it while the sheet is open.
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/**
 * Rating a document 1 to 5.
 *
 * The cached shelves are **patched** rather than invalidated: a rating changes one card's
 * stars, and refetching every page would reorder the grid under the reader's thumb and
 * re-download pages they already have.
 */
export function useRateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ source, id, stars }: { source: LibrarySource; id: string; stars: number }) =>
      api.rateLibraryDocument(source, id, stars),
    onSuccess: (rating, { source, id }) => {
      const patch = (document: LibraryDocument): LibraryDocument =>
        document.source === source && document.id === id ? { ...document, rating } : document;

      queryClient.setQueryData<LibraryDocument>(queryKeys.libraryDocument(source, id), (current) =>
        current ? patch(current) : current,
      );

      queryClient.setQueriesData<InfiniteData<LibraryPage>>({ queryKey: queryKeys.library }, (current) => {
        if (!current) return current;
        return {
          ...current,
          pages: current.pages.map((page) => ({ ...page, data: page.data.map(patch) })),
        };
      });
    },
  });
}

/** Vouching for someone else's upload. Every shelf is refetched, so the tick appears at once. */
export function useVerifyUpload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.verifyLibraryUpload(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.library }),
  });
}

/** Taking your own upload down (an admin may remove anyone's). */
export function useRemoveUpload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteLibraryUpload(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.library }),
  });
}

/**
 * Publishing an upload: the PDF is already in Drive by this point (see `lib/libraryUpload.ts`),
 * so this is only the row that describes it.
 */
export function usePublishUpload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LibraryUploadInput) => api.createLibraryUpload(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.library }),
  });
}
