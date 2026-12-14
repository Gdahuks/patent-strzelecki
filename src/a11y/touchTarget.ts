import { Platform } from 'react-native';

/**
 * The smallest touch target each platform asks for: 48 dp on Android (Material, and what the
 * Play pre-launch report measures against), 44 pt on iOS (Human Interface Guidelines).
 *
 * The iOS value is not a shortcut. The native navigation bar there is 44 pt tall, so a 48-pt
 * header button would stick out of it, while Android's toolbar is 56 dp and has room.
 *
 * Play's check reads a view's **bounds**, and `hitSlop` doesn't change those — a target widened
 * only by `hitSlop` works for a finger and still gets reported. Where the extra area has to be
 * real without moving anything on screen, it is made of padding cancelled out by a negative
 * margin of the same size.
 */
export const MIN_TOUCH = Platform.OS === 'android' ? 48 : 44;
