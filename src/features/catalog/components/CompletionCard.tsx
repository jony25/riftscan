import { StyleSheet, View } from 'react-native';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import type { CatalogCounts } from '@/db/repositories/catalog.repo';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCount } from '@/utils/currency';

interface Props {
  /** What the counts cover: the whole catalog, a set or the filtered cards. */
  label: string;
  counts: CatalogCounts;
  loading: boolean;
}

/** How much of the catalog (or of the current set/filter) the collection covers. */
export function CompletionCard({ label, counts, loading }: Props) {
  const { owned, total } = counts;
  const pct = total > 0 ? (owned / total) * 100 : 0;
  const pctText = pct > 0 && pct < 1 ? '<1' : formatCount(Math.floor(pct));
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`${label}. ${t.catalog.ownedLabel(formatCount(owned), formatCount(total))}`}>
      <View style={styles.row}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        {loading ? (
          <Skeleton width={72} height={18} borderRadius={radius.sm} />
        ) : (
          <Text style={styles.count}>{t.catalog.owned(formatCount(owned), formatCount(total))}</Text>
        )}
      </View>
      <ProgressBar value={owned} total={total} />
      <Text style={styles.pct}>{loading ? ' ' : t.catalog.percent(pctText)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  label: { ...typography.subtitle, color: colors.text, flexShrink: 1 },
  count: { ...typography.headline, color: colors.text, ...typography.numeric },
  pct: { ...typography.caption, color: colors.textMuted },
});
