/**
 * The smallest touch target Android asks for (Material), and what the Play pre-launch report
 * measures against: 48 dp.
 *
 * Used on Android only. The report covers nothing else, and the iOS build can't be checked by
 * touch on the simulator, so header controls there keep their size (iOS asks for 44 pt, and
 * the native bar is 44 pt tall anyway).
 *
 * The report reads a view's **bounds**, and `hitSlop` doesn't change those — a target widened
 * only by `hitSlop` works for a finger and still gets reported. Where the extra area has to be
 * real without moving anything on screen, it is made of padding cancelled out by a negative
 * margin of the same size. That only counts while the nearest native parent holds the whole
 * overhang: accessibility bounds are clipped to the parent.
 */
export const MIN_TOUCH_ANDROID = 48;
