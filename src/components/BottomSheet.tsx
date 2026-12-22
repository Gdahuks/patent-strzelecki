import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { useBottomInset } from './safeArea';

/**
 * A panel sliding in from the bottom, for a text worth reading without leaving the screen.
 *
 * Not a separate route: a new file under `app/` breaks the typecheck until the dev server has
 * been started, and `make ios`/`make android` chain through `tsc` — so the build would
 * silently fail to be produced at all.
 *
 * The bottom inset is applied here even when the caller is a tab screen: a `Modal` covers the
 * whole window, tab bar included.
 */
export function BottomSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const paddingBottom = useBottomInset(32);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* The backdrop is the first child, so a screen reader used to start on it instead
            of the sheet's title. The button below and the back gesture already handle
            closing, so the backdrop doesn't need to be an action — and as an action, it
            was the first thing to skip past. */}
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderTopColor: theme.border, paddingBottom },
          ]}
        >
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {/* Scrolling is essential here, not a nicety: a sheet can hold a whole article of
              the code, and any text outgrows it at a large system font size. */}
          <ScrollView style={styles.scroll}>{children}</ScrollView>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.accent },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.buttonLabel, { color: theme.onFill }]}>Zamknij</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  // The backdrop is dimmed with its own colour, not one from the theme: it covers the
  // screen the same way in both themes, and the theme palette has no translucent colour.
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  sheet: {
    maxHeight: '75%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    gap: 12,
  },
  title: { fontSize: 17, fontWeight: '700' },
  // `flexShrink` is essential for scrolling here, not cosmetic: Yoga's default
  // `flexShrink` is 0, so content taller than the sheet would spill past its bottom edge
  // instead of scrolling — exactly the case this sheet was built to handle.
  scroll: { flexShrink: 1 },
  button: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 22 },
  buttonLabel: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.65 },
});
