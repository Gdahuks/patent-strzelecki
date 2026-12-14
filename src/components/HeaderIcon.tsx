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
  neighbour,
}: {
  name: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  /** `danger` for destructive actions — the colour is the only warning left. */
  tone?: 'default' | 'danger';
  /** For icons that toggle a panel: the screen reader then says "expanded/collapsed". */
  expanded?: boolean;
  /** The side where another icon stands 8 dp away (Android) — see `hitSlop` below. */
  neighbour?: 'left' | 'right';
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      // Android. A native stack header (a lesson, an act, practice) puts the whole right-hand
      // group in one subview that clips touches to its own bounds, so `hitSlop` reaching out of
      // the group does nothing — a tap 3 dp right of a lesson's lone magnifier is lost, checked
      // on the emulator — and the 48-dp square is the target there. Inside the group it does
      // work: with 12 dp and the act screen's 8-dp gap, a tap 2 dp right of the index icon
      // opened the search (also checked). Hence 4 dp towards a `neighbour`, half the gap. The
      // tab header honours `hitSlop` in full; its icons stand alone at the screen's edges and
      // keep 12 dp sideways, with 4 dp up and down — the reach the old 32-dp icon had with 12.
      // iOS keeps 12 all round, as it always had; nothing on iOS changes in this pass.
      hitSlop={
        Platform.OS === 'android'
          ? {
              top: 4,
              bottom: 4,
              left: neighbour === 'left' ? 4 : 12,
              right: neighbour === 'right' ? 4 : 12,
            }
          : 12
      }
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
  // 46 × 32 dp, which Play's pre-launch report flagged on every screen — and which, in a
  // native stack header, was the whole finger target too (see `hitSlop` above). Vertically
  // the icon stays put, centred in the header; horizontally it moves by 1 dp, and a lone icon
  // takes 2 dp from the title (the act screen's pair narrows its gap by 4 dp, so its title
  // loses nothing and the index icon also moves by just 1 dp). iOS keeps the padding it had —
  // see `MIN_TOUCH_ANDROID`.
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
