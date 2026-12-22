import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { content } from '../content/store';
import type { AttemptAnswer } from '../db/database';
import { chosenTextOf } from '../engine/attemptAnswers';
import { useTheme } from '../theme';
import { Card, Muted } from './ui';
import { LawExcerpt } from './LawExcerpt';
import { LawLink } from './LawLink';

/**
 * A question from an exam attempt — one card for both hits and misses.
 *
 * The look has to be the same in both sections, because it's the same content and the same
 * things get done with it: read the correct answer, check the legal basis, jump back to the
 * lesson. Two things belong to misses only: the line with the user's own answer, which has
 * nothing to add when the answer was correct, and the text of the provision — under every
 * card it would stretch a twenty-question summary, and it's the mistakes that need explaining.
 *
 * The same component serves the summary right after the exam and the attempt history —
 * previously the two copies of the card lived separately and drifted apart on every change.
 */
export function AttemptAnswerCard({ answer }: { answer: AttemptAnswer }) {
  const theme = useTheme();
  const router = useRouter();

  const question = content.question(answer.questionId);
  if (!question) {
    return (
      <Card>
        <Muted>Pytania nie ma już w bieżącej paczce treści.</Muted>
      </Card>
    );
  }

  const lesson = question.lesson ? content.lesson(question.lesson) : undefined;
  const chosenText = chosenTextOf(
    answer,
    (questionId, answerId) => content.optionText(questionId, answerId),
    question.answers[question.correct],
  );

  return (
    <Card>
      {answer.critical ? (
        <Text style={[styles.badge, { color: theme.critical }]}>krytyczne</Text>
      ) : null}

      <Text style={[styles.question, { color: theme.text }]}>{question.question}</Text>

      {answer.wasCorrect ? null : answer.chosen ? (
        // Read by id, never by letter: the letter belonged to the bundle the exam was taken
        // with, and a content refresh reshuffles them. When the answer can't be recovered
        // the line is left out — no line beats a wrong one (`attemptAnswers.ts`).
        chosenText === null ? null : (
          <Text style={{ color: theme.bad, fontSize: 14 }}>Twoja odpowiedź: {chosenText}</Text>
        )
      ) : (
        <Text style={{ color: theme.bad, fontSize: 14 }}>Bez odpowiedzi</Text>
      )}

      <Text style={{ color: theme.good, fontSize: 14 }}>
        Poprawna: {question.answers[question.correct]}
      </Text>

      {question.law ? <LawLink law={question.law} /> : null}
      {answer.wasCorrect ? null : <LawExcerpt question={question} compact />}

      {lesson ? (
        <Pressable
          onPress={() => router.push(`/learn/${lesson.slug}`)}
          // The attempt card itself isn't tappable, so there's free space below the link
          // (16 px of card padding), and the target can be stretched past 44 px. Above, the
          // margin and the card's gap make the 12 dp it reaches up: a `Pressable` later in the
          // tree wins where two overlap, so with less room the lower edge of the legal basis,
          // or of the unfold button in `LawExcerpt`, opened the lesson.
          hitSlop={{ top: 12, bottom: 12, left: 4, right: 4 }}
          accessibilityRole="link"
          accessibilityLabel={`Powtórz lekcję: ${lesson.title}`}
          style={styles.lesson}
        >
          <Text style={{ color: theme.accent, fontSize: 14, marginTop: 4 }}>
            Powtórz lekcję: {lesson.title} →
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  badge: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  question: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  lesson: { marginTop: 6 },
});
