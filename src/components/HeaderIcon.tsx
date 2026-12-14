import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { MIN_TOUCH_ANDROID } from '../a11y/touchTarget';
import { useTheme } from '../theme';

/**
 * A header action, drawn as an icon instead of a word.
 *
 * Vector icons, not emoji or Unicode glyphs. Emoji render in their own fixed colours, so they
 * ignore the accent colour and look the same in both themes — a `🔍` next to a monochrome `☰`
 * produced a header made of two different visual worlds. Unicode glyphs have a different
 * problem: the closest one to a magnifying glass (`⌕`) is actually "TELEPHONE RECORDER", and
 * its look depends on the system font, so it would render as a box on some devices.
 * `@expo/vector-icons` ships with Expo already, so it isn't a new dependency.
 *
 * Text colour, not accent colour. Blue is iOS's convention for **text** buttons in a bar; on
 * icons it looked garish, and it also clashed with the back arrow, which the native header
 * draws in `headerTintColor` (i.e. the text colour). Toolbar icons on Android are in the
 * content colour, and the fact that they're tappable comes from their position, not their
 * colour. The one exception is `danger`, where the colour itself carries the warning.
 *
 * The label is required, because the icon alone says nothing to a screen reader — this is the
 * one place where the action's name still exists, ever since it disappeared from the screen.
 */
export function HeaderIcon({
  name,
  label,
  onPress,
  tone = 'default',
  expanded,
}: {
  name: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  /** `danger` for destructive actions — the colour is the only warning left. */
  tone?: 'default' | 'danger';
  /** For icons that toggle a panel: the screen reader then says "expanded/collapsed". */
  expanded?: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      // On Android the 48-dp square is the target already; 4 dp more fills the 56-dp toolbar
      // and is half the 8-dp gap between two icons on the act screen, so neither takes taps
      // from the other. iOS keeps the 12 dp it always had around its smaller button.
      hitSlop={Platform.OS === 'android' ? 4 : 12}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name={name} size={22} color={tone === 'danger' ? theme.bad : theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // On Android a 48-dp square with the glyph centred. Padding around a 22-pt glyph gave
  // 46 × 32 dp, which Play's pre-launch report flagged on every screen; `hitSlop` made the
  // finger target big enough but doesn't count towards the bounds it measures. Vertically the
  // icon stays put (the toolbar is 56 dp); horizontally it moves by 1 dp, and a lone icon
  // takes 2 dp from the title (the act screen's pair narrows its gap by 4 dp, so its title
  // loses nothing and the index icon also moves by just 1 dp). iOS
  // keeps the padding it had — see `MIN_TOUCH_ANDROID`.
  button: Platform.select({
    android: {
      minWidth: MIN_TOUCH_ANDROID,
      minHeight: MIN_TOUCH_ANDROID,
      alignItems: 'center',
      justifyContent: 'center',
    },
    default: { paddingHorizontal: 12, paddingVertical: 4 },
  }),
  pressed: { opacity: 0.6 },
});
