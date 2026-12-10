import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, gradients, radius, shadow, spacing, typography } from '@/theme';
import type { CollectionSummary } from '@/types/domain';
import { formatCents } from '@/utils/currency';

interface Props {
  summary: CollectionSummary | null;
  onOpenCollection: () => void;
  onScan: () => void;
}

/** Collection summary on Home (total value) and a shortcut to the scanner. */
export function PortfolioCard({ summary, onOpenCollection, onScan }: Props) {
  const empty = summary != null && summary.totalCards === 0;
  return (
    <View style={styles.card}>
      <Pressable
        onPress={empty ? onScan : onOpenCollection}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={
          summary && !empty ? t.portfolio.worth(formatCents(summary.totalValueCents)) : t.portfolio.startTitle
        }>
        <View style={styles.titleRow}>
          <Text style={styles.overline}>{t.portfolio.yourCollection}</Text>
          <Icon name="chevron" size={18} color={colors.textMuted} />
        </View>
        {summary == null ? (
          <Skeleton width={160} height={34} borderRadius={8} />
        ) : empty ? (
          <>
            <Text style={styles.emptyTitle}>{t.portfolio.startTitle}</Text>
            <Text style={styles.caption}>{t.portfolio.startText}</Text>
          </>
        ) : (
          <>
            <Text style={styles.value}>{formatCents(summary.totalValueCents)}</Text>
            <Text style={styles.caption}>
              {summary.totalCards} {t.common.cards(summary.totalCards)} · {summary.uniqueCards}{' '}
              {t.common.unique(summary.uniqueCards)}
            </Text>
          </>
        )}
      </Pressable>
      <Pressable
        onPress={onScan}
        style={({ pressed }) => [styles.scan, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={t.portfolio.scanLabel}>
        <Icon name="scan" size={26} color={colors.onPrimary} />
        <Text style={styles.scanLabel}>{t.portfolio.scan}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Concentric corners: the scan button's radius (md) + the padding (md) = the card's (xl).
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    backgroundImage: gradients.hero,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryBorder,
    ...shadow.card,
  },
  main: { flex: 1, gap: spacing.xs, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overline: { ...typography.overline, color: colors.textMuted },
  value: { ...typography.display, color: colors.text, ...typography.numeric },
  emptyTitle: { ...typography.headline, color: colors.text },
  caption: { ...typography.caption, color: colors.textMuted },
  scan: {
    width: 88,
    minHeight: 96,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  scanLabel: { ...typography.caption, fontWeight: '700', color: colors.onPrimary },
});
