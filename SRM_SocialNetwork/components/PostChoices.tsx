import { Check, CircleCheck, CircleX, Timer } from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useAnswerQuiz, useVotePoll } from '../hooks/useFeed';
import { ApiError } from '../lib/api';
import { clockTime, timeUntil } from '../lib/format';
import type { Post, PostOption } from '../types';
import { useTheme } from '../theme';

function percent(count: number | null, total: number): number {
  if (!count || total === 0) return 0;
  return Math.round((count / total) * 100);
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

/** A result line: option text over a bar sized by its share of the votes. */
function ResultRow({
  option,
  total,
  tone,
  marker,
}: {
  option: PostOption;
  total: number;
  tone: 'neutral' | 'mine' | 'correct' | 'wrong';
  marker?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const share = percent(option.voteCount, total);
  const barColor =
    tone === 'correct'
      ? colors.success
      : tone === 'wrong'
        ? colors.destructive
        : tone === 'mine'
          ? colors.brand
          : colors.input;

  return (
    <View
      className={cn(
        'border-border mb-2 overflow-hidden rounded-xl border bg-background',
        tone === 'correct' && 'border-success/50',
        tone === 'wrong' && 'border-destructive/45',
      )}
      accessibilityLabel={`${option.text}: ${share} percent, ${plural(option.voteCount ?? 0, 'vote', 'votes')}`}
    >
      <View
        className="absolute bottom-0 left-0 top-0"
        style={{ width: `${share}%`, backgroundColor: `${barColor}33` }}
      />
      <View className="flex-row items-center gap-2 px-3 py-2.5">
        {marker}
        <Text className={cn('flex-1 text-[13.5px]', tone !== 'neutral' && 'font-bold')} numberOfLines={3}>
          {option.text}
        </Text>
        <Text className="text-[12.5px] font-bold text-subtle">{share}%</Text>
      </View>
    </View>
  );
}

/**
 * When voting closes, or that it has: "Closes in 3h", then "Ended • final results • removed
 * at 7:30 pm". The server decides all of it; this only reads the post.
 */
function ExpiryLine({ post, closed, noun }: { post: Post; closed: boolean; noun: 'Poll' | 'Quiz' }) {
  const { colors } = useTheme();
  if (!post.expiresAt) return null;
  return (
    <View
      className={cn(
        'mb-2 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1',
        closed ? 'bg-secondary' : 'bg-notice',
      )}
      accessibilityRole="text"
    >
      <Timer size={12} color={closed ? colors.mutedForeground : colors.noticeForeground} />
      <Text className={cn('text-[11.5px] font-bold', closed ? 'text-muted-foreground' : 'text-notice-foreground')}>
        {closed
          ? `${noun} ended • final results${post.autoDeleteAt ? ` • removed at ${clockTime(post.autoDeleteAt)}` : ''}`
          : `Closes ${timeUntil(post.expiresAt)}`}
      </Text>
    </View>
  );
}

const CHOICE = 'mb-2 flex-row items-center justify-between gap-2.5 rounded-xl border-[1.5px] px-3 py-[11px]';

/**
 * A poll: vote once, then see the split. Before voting the options carry no counts (the
 * server does not send them), only the total - so nothing on screen can nudge the vote.
 */
export function PollBlock({ post, canAnswer }: { post: Post; canAnswer: boolean }) {
  const { colors } = useTheme();
  const poll = post.poll!;
  const vote = useVotePoll();
  const [error, setError] = useState<string | null>(null);
  const pendingOption = vote.isPending ? vote.variables?.optionId : null;

  const choose = (optionId: string) => {
    if (vote.isPending) return;
    setError(null);
    vote.mutate(
      { postId: post.id, optionId },
      { onError: (caught) => setError(caught instanceof ApiError ? caught.message : 'Your vote was not saved.') },
    );
  };

  const closed = poll.closed === true;
  return (
    <View className="mb-1 mt-0.5">
      <ExpiryLine post={post} closed={closed} noun="Poll" />
      {poll.resultsVisible
        ? poll.options.map((option) => (
            <ResultRow
              key={option.id}
              option={option}
              total={poll.totalVotes}
              tone={option.id === poll.myVoteOptionId ? 'mine' : 'neutral'}
              marker={
                option.id === poll.myVoteOptionId ? <Check size={14} color={colors.brand} strokeWidth={3} /> : null
              }
            />
          ))
        : poll.options.map((option) => (
            <Pressable
              key={option.id}
              className={cn(
                CHOICE,
                'border-border active:border-brand active:bg-brand/5 bg-background',
                (!canAnswer || vote.isPending) && 'opacity-60',
              )}
              onPress={() => choose(option.id)}
              disabled={!canAnswer || vote.isPending}
              accessibilityRole="button"
              accessibilityLabel={`Vote for ${option.text}`}
            >
              <Text className="shrink text-[13.5px]">{option.text}</Text>
              {pendingOption === option.id ? <ActivityIndicator size="small" color={colors.brand} /> : null}
            </Pressable>
          ))}

      {error ? <Text className="text-destructive mt-0.5 text-xs">{error}</Text> : null}
      <Text className="text-muted-foreground mt-1.5 text-[11.5px]">
        {plural(poll.totalVotes, 'vote', 'votes')}
        {poll.resultsVisible
          ? poll.myVoteOptionId
            ? ' • you voted'
            : post.viewer.isAuthor
              ? ' • your poll'
              : closed
                ? ' • voting has closed'
                : ''
          : canAnswer
            ? ' • vote to see results'
            : ' • voting needs a verified university email'}
      </Text>
    </View>
  );
}

/**
 * An MCQ quiz: pick an option, submit once. The app never knows the answer beforehand -
 * the server marks the attempt and only its reply reveals the correct option.
 */
export function QuizBlock({ post, canAnswer }: { post: Post; canAnswer: boolean }) {
  const { colors } = useTheme();
  const quiz = post.quiz!;
  const answer = useAnswerQuiz();
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!selected || answer.isPending) return;
    setError(null);
    answer.mutate(
      { postId: post.id, optionId: selected },
      { onError: (caught) => setError(caught instanceof ApiError ? caught.message : 'Your answer was not saved.') },
    );
  };

  const closed = quiz.closed === true;

  if (quiz.resultsVisible) {
    const mine = quiz.myAnswer;
    return (
      <View className="mb-1 mt-0.5">
        <ExpiryLine post={post} closed={closed} noun="Quiz" />
        {mine ? (
          <View
            className={cn(
              'mb-2.5 flex-row items-center gap-2 rounded-xl px-3 py-[9px]',
              mine.isCorrect ? 'bg-success-soft' : 'bg-destructive-soft',
            )}
          >
            {mine.isCorrect ? (
              <CircleCheck size={16} color={colors.success} />
            ) : (
              <CircleX size={16} color={colors.destructive} />
            )}
            <Text className={cn('flex-1 text-[13px] font-bold', mine.isCorrect ? 'text-success' : 'text-destructive')}>
              {mine.isCorrect ? 'Correct!' : 'Not quite - the correct answer is marked below.'}
            </Text>
          </View>
        ) : (
          <Text className="text-muted-foreground mb-2 text-xs">
            {post.viewer.isAuthor ? 'Your quiz' : 'This quiz has ended'} - the correct answer is marked.
          </Text>
        )}

        {quiz.options.map((option) => {
          const isCorrect = option.id === quiz.correctOptionId;
          const isMine = option.id === mine?.optionId;
          return (
            <ResultRow
              key={option.id}
              option={option}
              total={quiz.totalAnswers}
              tone={isCorrect ? 'correct' : isMine ? 'wrong' : 'neutral'}
              marker={
                isCorrect ? (
                  <CircleCheck size={15} color={colors.success} />
                ) : isMine ? (
                  <CircleX size={15} color={colors.destructive} />
                ) : null
              }
            />
          );
        })}
        <Text className="text-muted-foreground mt-1.5 text-[11.5px]">{plural(quiz.totalAnswers, 'answer', 'answers')}</Text>
      </View>
    );
  }

  return (
    <View className="mb-1 mt-0.5">
      <ExpiryLine post={post} closed={closed} noun="Quiz" />
      {quiz.options.map((option, index) => {
        const isSelected = selected === option.id;
        return (
          <Pressable
            key={option.id}
            className={cn(
              CHOICE,
              isSelected ? 'border-brand bg-brand/5' : 'border-border bg-background',
              !canAnswer && 'opacity-60',
            )}
            onPress={() => setSelected(option.id)}
            disabled={!canAnswer || answer.isPending}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            accessibilityLabel={option.text}
          >
            <View
              className={cn(
                'h-6 w-6 items-center justify-center rounded-full border-[1.5px]',
                isSelected ? 'bg-brand border-brand' : 'border-border',
              )}
            >
              <Text className={cn('text-[11px] font-bold', isSelected ? 'text-on-accent' : 'text-subtle')}>
                {String.fromCharCode(65 + index)}
              </Text>
            </View>
            <Text className="flex-1 text-[13.5px]">{option.text}</Text>
          </Pressable>
        );
      })}

      {error ? <Text className="text-destructive mt-0.5 text-xs">{error}</Text> : null}

      {canAnswer ? (
        <Button
          className="mt-0.5 h-11 rounded-xl"
          onPress={submit}
          disabled={!selected}
          loading={answer.isPending}
          accessibilityLabel="Submit answer"
        >
          <Text className="text-[13.5px] font-bold">{selected ? 'Submit answer' : 'Choose an answer'}</Text>
        </Button>
      ) : null}

      <Text className="text-muted-foreground mt-1.5 text-[11.5px]">
        {plural(quiz.totalAnswers, 'answer', 'answers')}
        {canAnswer ? ' • one attempt' : ' • answering needs a verified university email'}
      </Text>
    </View>
  );
}
