import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

/** Thin bar for owned/total; turns green when complete. */
export function ProgressBar({ value, total, height = 6 }: { value: number; total: number; height?: number }) {
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  const complete = total > 0 && value >= total;
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View
        style={[
          styles.fill,
          { width: `${ratio * 100}%`, borderRadius: height / 2 },
          complete && { backgroundColor: colors.success },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: colors.surfaceRaised, overflow: 'hidden', borderRadius: radius.pill },
  fill: { height: '100%', backgroundColor: colors.primary },
});
