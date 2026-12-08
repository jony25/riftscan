import { StyleSheet, Text, View } from 'react-native';

import { Skeleton } from '@/components/ui/Skeleton';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import type { CollectionSummary } from '@/types/domain';
import { formatCents } from '@/utils/currency';

interface Props {
  summary: CollectionSummary;
  filtered: boolean;
  loading?: boolean;
}

/** Tarjeta con el valor total de la colección (o de lo filtrado) y el número de cartas. */
export function TotalValueHeader({ summary, filtered, loading = false }: Props) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`Valor ${formatCents(summary.totalValueCents)}`}>
      <Text style={styles.overline}>{filtered ? 'Valor filtrado' : 'Valor estimado'}</Text>
      {loading ? (
        <Skeleton width={170} height={36} borderRadius={8} />
      ) : (
        <Text style={styles.value}>{formatCents(summary.totalValueCents)}</Text>
      )}
      <View style={styles.stats}>
        <Stat value={summary.totalCards} label={summary.totalCards === 1 ? 'carta' : 'cartas'} />
        <View style={styles.divider} />
        <Stat value={summary.uniqueCards} label={summary.uniqueCards === 1 ? 'distinta' : 'distintas'} />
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
