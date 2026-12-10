import * as Haptics from 'expo-haptics';

// Haptics are a nicety: a device without a vibrator (or with it disabled) must never throw.

/** Light tick for toggles: sort, view mode, chips, tabs. */
export function selectionHaptic() {
  Haptics.selectionAsync().catch(() => {});
}

/** Short tap for presses that start something (shutter, long press). */
export function impactHaptic() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Something worked (a card was added, a backup restored). */
export function successHaptic() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
