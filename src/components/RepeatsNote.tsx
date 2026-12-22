import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { content } from '../content/store';
import type { ExamProfile } from '../engine/exam';
import { plural } from '../engine/plural';
import { useTheme } from '../theme';
import { BottomSheet } from './BottomSheet';

const TITLE = 'Dlaczego część pytań się powtarza?';
/** The area used as the example: small, and with a fixed number of questions on every paper. */
const EXAMPLE_AREA = 'zg-regulaminy';

/**
 * A question mark that explains why the same questions keep coming back in the mock exam.
 *
 * The paper follows the real exam's areas, and some areas are small, so repeats are part of
 * the design — but they look like a bug. Behind a tap, because whoever isn't puzzled doesn't
 * need the paragraph.
 */
export function RepeatsNote({ profile }: { profile: ExamProfile }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const size = content.questionsForSets([EXAMPLE_AREA]).length;
  const drawn
    = profile.layers.find((layer) => layer.sources.some((it) => it.category === EXAMPLE_AREA))
      ?.count ?? 0;

  const paragraphs = [
    'Tak ma być. W jednym egzaminie żadne pytanie się nie powtórzy, ale w kolejnych zobaczysz'
      + ' część tych samych.',
    'Każdy egzamin składa się z pytań z tych samych działów, a niektóre działy są małe.'
      + ` Z regulaminów mamy na przykład ${size} ${plural(size, 'pytanie', 'pytania', 'pytań')},`
      + ` a w każdym egzaminie ${plural(drawn, 'jest', 'są', 'jest')} ${drawn} z nich, więc szybko`
      + ' trafiasz na znajome.',
    // „Z tych samych działów", not „ten sam podział": how a real committee splits the opening
    // four between the Act and the safety rules is not known (`PATENT_PROFILE`).
    'Na prawdziwym egzaminie pytania są z tych samych działów. Gdyby wziąć dziesięć takich'
      + ' egzaminów, część pytań pewnie też by się powtórzyła. Dlatego pytania, które już były,'
      + ' wracają też tutaj, ale rzadko już w następnym egzaminie.',
    'Te, które często widzisz, opanuj najlepiej, bo mają największą szansę się trafić.',
    'Egzamin próbny jest po to, żeby sprawdzić, jak poszłoby Ci na prawdziwym. Jeśli chcesz'
      + ' przerobić wszystkie pytania, lepsze będą fiszki albo test ABC w zakładce Ćwiczenia.',
  ];

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        // Without it the label is assembled from the children, the icon's glyph included.
        accessibilityLabel={TITLE}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <Ionicons name="help-circle-outline" size={20} color={theme.accent} />
        <Text style={[styles.label, { color: theme.accent }]}>{TITLE}</Text>
      </Pressable>

      <BottomSheet visible={open} title={TITLE} onClose={() => setOpen(false)}>
        <View style={styles.text}>
          {paragraphs.map((paragraph) => (
            <Text key={paragraph} style={[styles.paragraph, { color: theme.text }]}>
              {paragraph}
            </Text>
          ))}
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  // 48 dp to tap. The row closes the card, so the lower part of it lies in the card's own
  // padding instead of making the card taller.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    // At a large font the label wraps, and without this its second line met the card's edge.
    paddingVertical: 12,
    marginBottom: -12,
  },
  label: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  pressed: { opacity: 0.6 },
  text: { gap: 12 },
  paragraph: { fontSize: 15, lineHeight: 23 },
});
