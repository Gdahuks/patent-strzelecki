import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { approvedExcerpt, type ExcerptLine, excerptPreview, GAP } from '../content/lawExcerpt';
import type { Question } from '../content/types';
import { useTheme } from '../theme';

/**
 * The provision itself under its link: the sentence that opens a list, then the cited point.
 *
 * What the basis names stands out in the text colour, the context around it is dimmed — weight
 * and colour together, so the difference survives without colour vision. A long provision
 * starts folded and opens in place; the link above always leads to the full act.
 *
 * Mount it with a `key` of the question, so an unfolded provision doesn't carry over to the
 * next one. Renders nothing for a question whose excerpt hasn't been read against its answer
 * (`lawExcerpt.ts`) — the link alone is the normal state for those.
 *
 * @param compact for the exam summary, where the text around it is 14 px rather than 16 and
 *   the links above and below reach out with a `hitSlop` instead of a tall target.
 */
export function LawExcerpt({
  question,
  compact = false,
}: {
  question: Question;
  compact?: boolean;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const lines = useMemo(() => approvedExcerpt(question), [question]);
  if (!lines) return null;

  const preview = excerptPreview(lines);
  const folds = preview.length < lines.length;
  const shown = open ? lines : preview;
  const text = [styles.text, compact && styles.textCompact];

  return (
    <View style={compact ? styles.wrapperCompact : styles.wrapper}>
      {/* One stop for a screen reader: read line by line, a point would be separated from the
          sentence that gives it its meaning — the very thing this block exists to prevent. */}
      <View
        accessible
        accessibilityLabel={`Treść przepisu: ${spoken(shown)}`}
        style={[styles.block, { borderLeftColor: theme.accent }]}
      >
        {shown.map((line, index) => {
          const tone = line.cited
            ? { color: theme.text, fontWeight: '500' as const }
            : { color: theme.muted };
          return (
            <View key={index} style={[styles.line, { marginLeft: line.depth * INDENT }]}>
              {line.label ? (
                <Text style={[text, tone, styles.label]}>{line.label}</Text>
              ) : null}
              <Text style={[text, styles.body, tone]}>{line.text}</Text>
            </View>
          );
        })}
      </View>

      {folds ? (
        <Pressable
          onPress={() => setOpen((value) => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? 'Zwiń przepis' : 'Pokaż cały przepis'}
          style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
        >
          <Text style={[styles.toggleLabel, { color: theme.accent }]}>
            {open ? 'Zwiń ▴' : 'Pokaż całość ▾'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The excerpt as one spoken label. „[…]" read aloud is noise or silence, depending on the
 * reader, and the weight that sets the cited point apart is not read at all — both need words.
 */
function spoken(lines: ExcerptLine[]): string {
  const cited = lines.findIndex((line) => line.cited);
  return lines
    .map((line, index) => {
      const text =
        line.text === GAP ? 'Pominięto inne punkty.' : `${line.label} ${line.text}`.trim();
      return index === cited && index > 0 ? `Wskazany przepis: ${text}` : text;
    })
    .join(' ');
}

const INDENT = 14;

const styles = StyleSheet.create({
  // In practice the link above keeps a 50-dp target by overhanging 22 dp below its text
  // (`LawLink`, `roomy`). The list's own gap is 12, so 10 more leaves the two side by side. The
  // question screen has the plain link and takes the same spacing only to look the same.
  wrapper: { marginTop: 10 },
  // In a card the gap is 6 and the link above reaches 6 dp down; 2 more keep it off the text.
  // The room below belongs to the lesson link (`AttemptAnswerCard`).
  wrapperCompact: { marginTop: 2 },
  block: { borderLeftWidth: 3, paddingLeft: 12, paddingVertical: 2, gap: 4 },
  line: { flexDirection: 'row', gap: 6 },
  text: { fontSize: 15, lineHeight: 22 },
  textCompact: { fontSize: 14, lineHeight: 20 },
  label: { fontWeight: '600' },
  body: { flex: 1 },
  toggle: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', paddingRight: 16 },
  toggleLabel: { fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
