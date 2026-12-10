import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

const FADE = 16;

/**
 * Background behind the status bar for screens that scroll under it: the clock and icons
 * stay readable, and the content fades out instead of being cut by a hard line.
 * Render it last, so it sits on top.
 */
export function StatusBarScrim() {
  const { top } = useSafeAreaInsets();
  if (top === 0) return null;
  const solid = Math.round((top / (top + FADE)) * 100);
  return (
    <View
      style={[
        styles.scrim,
        {
          height: top + FADE,
          backgroundImage: `linear-gradient(180deg, ${colors.background} ${solid}%, ${colors.background}00 100%)`,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' },
});
