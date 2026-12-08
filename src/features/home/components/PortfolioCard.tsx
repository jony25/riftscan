import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import type { CollectionSummary } from '@/types/domain';
import { formatCents } from '@/utils/currency';

interface Props {
  summary: CollectionSummary | null;
  onOpenCollection: () => void;
  onScan: () => void;
}

/** Resumen de la colección en Inicio (valor total) y acceso rápido al escáner. */
export function PortfolioCard({ summary, onOpenCollection, onScan }: Props) {
  const empty = summary != null && summary.totalCards === 0;
  return (
    <View style={styles.card}>
      <Pressable
        onPress={empty ? onScan : onOpenCollection}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={
          summary && !empty ? `Tu colección vale ${formatCents(summary.totalValueCents)}` : 'Empieza tu colección'
        }>
        <View style={styles.titleRow}>
          <Text style={styles.overline}>Tu colección</Text>
          <Icon name="chevron" size={18} color={colors.textMuted} />
        </View>
        {summary == null ? (
          <Skeleton width={160} height={34} borderRadius={8} />
        ) : empty ? (
          <>
            <Text style={styles.emptyTitle}>Empieza tu colección</Text>
            <Text style={styles.caption}>Escanea una carta o búscala aquí arriba y pulsa «+».</Text>
          </>
        ) : (
          <>
            <Text style={styles.value}>{formatCents(summary.totalValueCents)}</Text>
            <Text style={styles.caption}>
              {summary.totalCards} {summary.totalCards === 1 ? 'carta' : 'cartas'} · {summary.uniqueCards}{' '}
              {summary.uniqueCards === 1 ? 'distinta' : 'distintas'}
            </Text>
          </>
        )}
      </Pressable>
      <Pressable
        onPress={onScan}
        style={({ pressed }) => [styles.scan, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Escanear una carta">
        <Icon name="scan" size={26} color={colors.onPrimary} />
        <Text style={styles.scanLabel}>Escanear</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  main: { flex: 1, gap: spacing.xs, padding: spacing.xs },
  pressed: { opacity: 0.8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overline: { ...typography.overline, color: colors.textMuted },
  value: { ...typography.display, color: colors.text, ...typography.numeric },
  emptyTitle: { ...typography.headline, color: colors.text },
  caption: { ...typography.caption, color: colors.textMuted },
  scan: {
    width: 88,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  scanLabel: { ...typography.caption, fontWeight: '700', color: colors.onPrimary },
});
