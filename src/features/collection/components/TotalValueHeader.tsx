import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';
import type { CollectionSummary } from '@/types/domain';
import { formatCents } from '@/utils/currency';

interface Props {
  summary: CollectionSummary;
  filtered: boolean;
}

export function TotalValueHeader({ summary, filtered }: Props) {
  return (
    <View style={styles.container} accessible accessibilityLabel={`Valor ${formatCents(summary.totalValueCents)}`}>
      <Text style={styles.caption}>{filtered ? 'Valor (filtrado)' : 'Valor de la colección'}</Text>
      <Text style={styles.value}>{formatCents(summary.totalValueCents)}</Text>
      <Text style={styles.caption}>
        {summary.totalCards} {summary.totalCards === 1 ? 'carta' : 'cartas'} · {summary.uniqueCards}{' '}
        {summary.uniqueCards === 1 ? 'distinta' : 'distintas'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: 2 },
  caption: { ...typography.caption, color: colors.textMuted },
  value: { fontSize: 30, fontWeight: '800', color: colors.primary },
});
