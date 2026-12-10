import { StyleSheet, Text, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { t } from '@/i18n';
import { colors, domainColors, radius, rarityColors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCents } from '@/utils/currency';
import { formatShortDate } from '@/utils/date';

import { RulesText } from './RulesText';

interface Props {
  card: Card;
  /** Copies in the collection (null = don't show). */
  owned?: number | null;
  imageWidth?: number;
}

/** Card sheet: image, data, rules text and estimated prices. */
export function CardDetails({ card, owned = null, imageWidth = 132 }: Props) {
  const stats = [
    card.energyCost != null && { label: t.card.energy, value: card.energyCost },
    card.powerCost != null && card.powerCost > 0 && { label: t.card.power, value: card.powerCost },
    card.might != null && { label: t.card.might, value: card.might },
  ].filter((s): s is { label: string; value: number } => !!s);

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <CardImage card={card} width={imageWidth} />
        <View style={styles.info}>
          <Text style={styles.name}>{card.name}</Text>
          <Text style={styles.meta}>
            {card.setCode} · #{card.collectorNumber} · {t.labels.type[card.type]}
          </Text>
          <View style={styles.badges}>
            <Badge text={t.labels.rarity[card.rarity]} color={rarityColors[card.rarity]} />
            <Badge text={t.labels.domain[card.domain]} color={domainColors[card.domain]} />
            {card.domainSecondary && (
              <Badge text={t.labels.domain[card.domainSecondary]} color={domainColors[card.domainSecondary]} />
            )}
          </View>
          {stats.length > 0 && (
            <View style={styles.stats}>
              {stats.map((s) => (
                <View key={s.label} style={styles.stat}>
                  <Text style={styles.statValue}>{s.value}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
          )}
          {owned != null && (
            <Text style={[styles.owned, owned > 0 && { color: colors.success }]}>
              {owned > 0 ? t.card.owned(owned) : t.card.notOwned}
            </Text>
          )}
        </View>
      </View>

      {card.rulesText ? <RulesText text={card.rulesText} style={styles.rules} /> : null}

      <View style={styles.prices}>
        <Price label={t.common.normal} cents={card.priceNormalCents} />
        <Price label={t.common.foil} cents={card.priceFoilCents} />
      </View>
      <Text style={styles.footnote}>
        {card.priceUpdatedAt ? t.card.priceSource(formatShortDate(card.priceUpdatedAt)) : t.card.noPriceYet}
        {card.artist ? `\n${t.card.illustrator(card.artist)}` : ''}
      </Text>
    </View>
  );
}

function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={[styles.badge, { borderColor: color, backgroundColor: `${color}22` }]}>
      <Text style={[styles.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

function Price({ label, cents }: { label: string; cents: number | null }) {
  return (
    <View style={styles.price}>
      <Text style={styles.priceLabel}>{label}</Text>
      <Text style={[styles.priceValue, cents == null && styles.priceNone]}>{formatCents(cents)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  top: { flexDirection: 'row', gap: spacing.lg },
  info: { flex: 1, gap: spacing.sm },
  name: { ...typography.title, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  badge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeText: { ...typography.caption, fontWeight: '600' },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { alignItems: 'center' },
  statValue: { ...typography.subtitle, color: colors.text },
  statLabel: { fontSize: 10, color: colors.textMuted },
  owned: { ...typography.caption, color: colors.textMuted },
  rules: {
    ...typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    lineHeight: 21,
  },
  prices: { flexDirection: 'row', gap: spacing.md },
  price: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    gap: 2,
  },
  priceLabel: { ...typography.overline, color: colors.textMuted },
  priceValue: { ...typography.title, color: colors.primary, ...typography.numeric },
  priceNone: { color: colors.textMuted },
  footnote: { fontSize: 11, lineHeight: 16, color: colors.textMuted },
});
