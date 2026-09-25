import { Check, CircleCheck, CircleX } from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { useAnswerQuiz, useVotePoll } from '../hooks/useFeed';
import { ApiError } from '../lib/api';
import type { Post, PostOption } from '../types';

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
  const share = percent(option.voteCount, total);
  const barColor =
    tone === 'correct'
      ? COLORS.successGreen
      : tone === 'wrong'
        ? COLORS.errorRed
        : tone === 'mine'
          ? COLORS.accentOrange
          : COLORS.borderBeige;

  return (
    <View
      style={[styles.result, tone === 'correct' && styles.resultCorrect, tone === 'wrong' && styles.resultWrong]}
      accessibilityLabel={`${option.text}: ${share} percent, ${plural(option.voteCount ?? 0, 'vote', 'votes')}`}
    >
      <View style={[styles.resultBar, { width: `${share}%`, backgroundColor: `${barColor}33` }]} />
      <View style={styles.resultContent}>
        {marker}
        <Text style={[styles.optionText, styles.resultText, tone !== 'neutral' && styles.bold]} numberOfLines={3}>
          {option.text}
        </Text>
        <Text style={styles.share}>{share}%</Text>
      </View>
    </View>
  );
}

/**
 * A poll: vote once, then see the split. Before voting the options carry no counts (the
 * server does not send them), only the total - so nothing on screen can nudge the vote.
 */
export function PollBlock({ post, canAnswer }: { post: Post; canAnswer: boolean }) {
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

  return (
    <View style={styles.block}>
      {poll.resultsVisible
        ? poll.options.map((option) => (
            <ResultRow
              key={option.id}
              option={option}
              total={poll.totalVotes}
              tone={option.id === poll.myVoteOptionId ? 'mine' : 'neutral'}
              marker={
                option.id === poll.myVoteOptionId ? <Check size={14} color={COLORS.accentOrange} strokeWidth={3} /> : null
              }
            />
          ))
        : poll.options.map((option) => (
            <TouchableOpacity
              key={option.id}
              style={[styles.choice, (!canAnswer || vote.isPending) && styles.choiceDisabled]}
              onPress={() => choose(option.id)}
              disabled={!canAnswer || vote.isPending}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Vote for ${option.text}`}
            >
              <Text style={styles.optionText}>{option.text}</Text>
              {pendingOption === option.id ? <ActivityIndicator size="small" color={COLORS.accentOrange} /> : null}
            </TouchableOpacity>
          ))}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.footnote}>
        {plural(poll.totalVotes, 'vote', 'votes')}
        {poll.resultsVisible
          ? poll.myVoteOptionId
            ? ' • you voted'
            : ' • your poll'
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

  if (quiz.resultsVisible) {
    const mine = quiz.myAnswer;
    return (
      <View style={styles.block}>
        {mine ? (
          <View style={[styles.verdict, mine.isCorrect ? styles.verdictRight : styles.verdictWrong]}>
            {mine.isCorrect ? (
              <CircleCheck size={16} color={COLORS.successGreen} />
            ) : (
              <CircleX size={16} color={COLORS.errorRed} />
            )}
            <Text style={[styles.verdictText, { color: mine.isCorrect ? COLORS.successGreen : COLORS.errorRed }]}>
              {mine.isCorrect ? 'Correct!' : 'Not quite - the correct answer is marked below.'}
            </Text>
          </View>
        ) : (
          <Text style={styles.authorNote}>Your quiz - the correct answer is marked.</Text>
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
                  <CircleCheck size={15} color={COLORS.successGreen} />
                ) : isMine ? (
                  <CircleX size={15} color={COLORS.errorRed} />
                ) : null
              }
            />
          );
        })}
        <Text style={styles.footnote}>{plural(quiz.totalAnswers, 'answer', 'answers')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.block}>
      {quiz.options.map((option, index) => {
        const isSelected = selected === option.id;
        return (
          <TouchableOpacity
            key={option.id}
            style={[styles.choice, isSelected && styles.choiceSelected, !canAnswer && styles.choiceDisabled]}
            onPress={() => setSelected(option.id)}
            disabled={!canAnswer || answer.isPending}
            activeOpacity={0.8}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            accessibilityLabel={option.text}
          >
            <View style={[styles.letter, isSelected && styles.letterSelected]}>
              <Text style={[styles.letterText, isSelected && styles.letterTextSelected]}>
                {String.fromCharCode(65 + index)}
              </Text>
            </View>
            <Text style={[styles.optionText, { flex: 1 }]}>{option.text}</Text>
          </TouchableOpacity>
        );
      })}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {canAnswer ? (
        <TouchableOpacity
          style={[styles.submit, (!selected || answer.isPending) && styles.submitDisabled]}
          onPress={submit}
          disabled={!selected || answer.isPending}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Submit answer"
        >
          {answer.isPending ? (
            <ActivityIndicator size="small" color={COLORS.whiteText} />
          ) : (
            <Text style={styles.submitText}>{selected ? 'Submit answer' : 'Choose an answer'}</Text>
          )}
        </TouchableOpacity>
      ) : null}

      <Text style={styles.footnote}>
        {plural(quiz.totalAnswers, 'answer', 'answers')}
        {canAnswer ? ' • one attempt' : ' • answering needs a verified university email'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 2, marginBottom: 4 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
    backgroundColor: '#FCFAF7',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
  },
  choiceSelected: { borderColor: COLORS.accentOrange, backgroundColor: `${COLORS.accentOrange}12` },
  choiceDisabled: { opacity: 0.6 },
  optionText: { fontSize: 13.5, color: COLORS.darkText, flexShrink: 1 },
  bold: { fontWeight: FONTS.bold as any },
  letter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterSelected: { backgroundColor: COLORS.accentOrange, borderColor: COLORS.accentOrange },
  letterText: { fontSize: 11, fontWeight: FONTS.bold as any, color: COLORS.secondaryText },
  letterTextSelected: { color: COLORS.whiteText },
  result: {
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
    backgroundColor: '#FCFAF7',
  },
  resultCorrect: { borderColor: `${COLORS.successGreen}80` },
  resultWrong: { borderColor: `${COLORS.errorRed}70` },
  resultBar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  resultContent: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  resultText: { flex: 1 },
  share: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.secondaryText },
  verdict: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  verdictRight: { backgroundColor: COLORS.successGreenSoft },
  verdictWrong: { backgroundColor: COLORS.errorRedSoft },
  verdictText: { flex: 1, fontSize: 13, fontWeight: FONTS.bold as any },
  authorNote: { fontSize: 12, color: COLORS.mutedText, marginBottom: 8 },
  submit: {
    backgroundColor: COLORS.primaryBrown,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 2,
  },
  submitDisabled: { opacity: 0.45 },
  submitText: { color: COLORS.whiteText, fontSize: 13.5, fontWeight: FONTS.bold as any },
  footnote: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 6 },
  error: { fontSize: 12, color: COLORS.errorRed, marginTop: 2 },
});
