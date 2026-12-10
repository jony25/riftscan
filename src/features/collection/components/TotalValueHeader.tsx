import { StyleSheet, Text, View } from 'react-native';

import { Skeleton } from '@/components/ui/Skeleton';
import { t } from '@/i18n';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import type { CollectionSummary } from '@/types/domain';
import { formatCents } from '@/utils/currency';

interface Props {
  summary: CollectionSummary;
  filtered: boolean;
  loading?: boolean;
}

/** Card with the total value of the collection (or of the filtered part) and the card count. */
export function TotalValueHeader({ summary, filtered, loading = false }: Props) {
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={t.collection.valueLabel(formatCents(summary.totalValueCents))}>
      <Text style={styles.overline}>{filtered ? t.collection.filteredValue : t.collection.estimatedValue}</Text>
      {loading ? (
        <Skeleton width={170} height={36} borderRadius={8} />
      ) : (
        <Text style={styles.value}>{formatCents(summary.totalValueCents)}</Text>
      )}
      <View style={styles.stats}>
        <Stat value={summary.totalCards} label={t.common.cards(summary.totalCards)} />
        <View style={styles.divider} />
        <Stat value={summary.uniqueCards} label={t.common.unique(summary.uniqueCards)} />
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Text style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text> {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    gap: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  overline: { ...typography.overline, color: colors.textMuted },
  value: { ...typography.display, color: colors.text, ...typography.numeric },
  stats: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  divider: { width: 1, height: 14, backgroundColor: colors.border },
  stat: { ...typography.callout, color: colors.textMuted },
  statValue: { color: colors.text, fontWeight: '700', ...typography.numeric },
});
