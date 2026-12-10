import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PriceChangeBadge } from '@/components/ui/PriceChangeBadge';
import { Text } from '@/components/ui/Text';
import type { PricePoint } from '@/db/repositories/prices.repo';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCents } from '@/utils/currency';
import { formatShortDate } from '@/utils/date';

const CHART_HEIGHT = 88;
/** Minimum bar height so a bar is visible even at the lowest price. */
const MIN_BAR = 0.12;

/** Reference price history (one bar per day) with total change, low and high. */
export function PriceHistoryChart({ points }: { points: PricePoint[] }) {
  if (points.length < 2) {
    return (
      <View style={styles.section}>
        <Header />
        <View style={styles.pending}>
          <Icon name="history" size={20} color={colors.textMuted} />
          <Text style={styles.pendingText}>
            {points.length === 1 ? t.priceHistory.onePrice(formatShortDate(points[0].date)) : t.priceHistory.noPrices}
          </Text>
        </View>
      </View>
    );
  }

  const values = points.map((p) => p.cents);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const first = points[0];
  const last = points[points.length - 1];
  const change = first.cents > 0 ? last.cents / first.cents - 1 : 0;
  const span = max - min;

  return (
    <View style={styles.section}>
      <Header right={<PriceChangeBadge change={change} />} />
      <View
        style={styles.chart}
        accessible
        accessibilityLabel={t.priceHistory.range(formatCents(first.cents), formatCents(last.cents))}>
        {points.map((p, i) => {
          const ratio = span === 0 ? 1 : MIN_BAR + (1 - MIN_BAR) * ((p.cents - min) / span);
          const isLast = i === points.length - 1;
          return (
            <View
              key={p.date}
              style={[
                styles.bar,
                {
                  height: Math.max(3, ratio * CHART_HEIGHT),
                  backgroundColor: isLast ? colors.primary : colors.borderStrong,
                },
              ]}
            />
          );
        })}
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisText}>{formatShortDate(first.date, false)}</Text>
        <Text style={styles.axisText}>{formatShortDate(last.date, false)}</Text>
      </View>
      <View style={styles.stats}>
        <Stat label={t.priceHistory.low} value={formatCents(min)} />
        <Stat label={t.priceHistory.high} value={formatCents(max)} />
        <Stat label={t.priceHistory.current} value={formatCents(last.cents)} highlight />
      </View>
    </View>
  );
}

function Header({ right }: { right?: React.ReactNode }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{t.priceHistory.title}</Text>
      {right}
    </View>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, highlight && styles.statValueStrong]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.headline, color: colors.text },
  pending: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pendingText: { ...typography.callout, color: colors.textMuted, flex: 1 },
  chart: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { flex: 1, maxWidth: 28, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -spacing.xs },
  axisText: { ...typography.caption, color: colors.textMuted },
  stats: { flexDirection: 'row', gap: spacing.sm },
  // Concentric with the section: radius.lg (18) − padding (lg 16) is too tight, so sm.
  stat: { flex: 1, padding: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, gap: 2 },
  statLabel: { ...typography.overline, color: colors.textMuted },
  statValue: { ...typography.callout, fontWeight: '600', color: colors.textSecondary, ...typography.numeric },
  statValueStrong: { fontWeight: '700', color: colors.text },
});
