import { StyleSheet, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import {
  CARD_ASPECT_RATIO,
  cardCornerRadius,
  colors,
  domainColors,
  gradients,
  radius,
  rarityColors,
  shadow,
  spacing,
  typography,
} from '@/theme';
import type { Card } from '@/types/domain';
import { formatCents } from '@/utils/currency';
import { formatShortDate } from '@/utils/date';

import { RulesText } from './RulesText';

interface Props {
  card: Card;
  /** Copies in the collection (null = don't show). */
  owned?: number | null;
  imageWidth?: number;
  /**
   * `compact`: image beside the data, for sheets. `hero`: large centered image over a glow
   * in the card's domain color, for the full card page.
   */
  layout?: 'compact' | 'hero';
}

/** Card image, data, rules text and estimated prices. */
export function CardDetails({ card, owned = null, imageWidth = 132, layout = 'compact' }: Props) {
  const stats = [
    card.energyCost != null && { label: t.card.energy, value: card.energyCost },
    card.powerCost != null && card.powerCost > 0 && { label: t.card.power, value: card.powerCost },
    card.might != null && { label: t.card.might, value: card.might },
  ].filter((s): s is { label: string; value: number } => !!s);
  const hero = layout === 'hero';

  const badges = (
    <View style={[styles.badges, hero && styles.centerRow]}>
      <Badge text={t.labels.rarity[card.rarity]} color={rarityColors[card.rarity]} />
      <Badge text={t.labels.domain[card.domain]} color={domainColors[card.domain]} />
      {card.domainSecondary && (
        <Badge text={t.labels.domain[card.domainSecondary]} color={domainColors[card.domainSecondary]} />
      )}
    </View>
  );
  const statRow =
    stats.length > 0 ? (
      <View style={[styles.stats, hero && styles.centerRow]}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>
    ) : null;
  const ownedLine =
    owned != null ? (
      <Text style={[styles.owned, hero && styles.centerText, owned > 0 && { color: colors.success }]}>
        {owned > 0 ? t.card.owned(owned) : t.card.notOwned}
      </Text>
    ) : null;
  const meta = (
    <Text style={[styles.meta, hero && styles.centerText]}>
      {card.setCode} · #{card.collectorNumber} · {t.labels.type[card.type]}
    </Text>
  );

  return (
    <View style={styles.container}>
      {hero ? (
        <View style={styles.hero}>
          <View
            style={[
              styles.glow,
              {
                height: imageWidth / CARD_ASPECT_RATIO + 2 * HERO_TOP,
                backgroundImage: gradients.glow(domainColors[card.domain]),
              },
            ]}
          />
          <View style={[styles.heroArt, { borderRadius: cardCornerRadius(imageWidth) }]}>
            <CardImage card={card} width={imageWidth} />
          </View>
          <View style={styles.heroInfo}>
            <Text style={styles.heroName} accessibilityRole="header">
              {card.name}
            </Text>
            {meta}
            {badges}
            {statRow}
            {ownedLine}
          </View>
        </View>
      ) : (
        <View style={styles.top}>
          <CardImage card={card} width={imageWidth} />
          <View style={styles.info}>
            <Text style={styles.name}>{card.name}</Text>
            {meta}
            {badges}
            {statRow}
            {ownedLine}
          </View>
        </View>
      )}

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
    <View style={[styles.badge, { backgroundColor: `${color}1F` }]}>
      <View style={[styles.badgeDot, { backgroundColor: color }]} />
      <Text style={styles.badgeText}>{text}</Text>
    </View>
  );
}

function Price({ label, cents }: { label: string; cents: number | null }) {
  return (
    <View style={styles.price}>
      <Text style={styles.priceLabel}>{label}</Text>
      <Text style={[styles.priceValue, cents == null && styles.priceNone]} numberOfLines={1} adjustsFontSizeToFit>
        {formatCents(cents)}
      </Text>
    </View>
  );
}

/** Space above the hero art; the glow extends the same distance above and below it. */
const HERO_TOP = spacing.xl;

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  top: { flexDirection: 'row', gap: spacing.lg },
  info: { flex: 1, gap: spacing.sm },
  name: { ...typography.title, color: colors.text },
  hero: { alignItems: 'center', paddingTop: HERO_TOP, gap: spacing.xl },
  // Centered on the art and wider than the screen: it shows as light spilling from the card's sides
  // and fades out before reaching the top bar or the screen edges.
  glow: { position: 'absolute', top: 0, left: -spacing.xxl * 2, right: -spacing.xxl * 2 },
  heroArt: { ...shadow.art, backgroundColor: colors.surfaceAlt },
  heroInfo: { alignSelf: 'stretch', alignItems: 'center', gap: spacing.sm },
  heroName: { ...typography.display, color: colors.text, textAlign: 'center' },
  centerRow: { justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  meta: { ...typography.callout, color: colors.textMuted, ...typography.numeric },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingLeft: spacing.sm,
    paddingRight: 10,
    paddingVertical: 4,
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { ...typography.caption, fontWeight: '600', color: colors.text },
  stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  stat: {
    minWidth: 64,
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  statValue: { ...typography.headline, color: colors.text, ...typography.numeric },
  statLabel: { ...typography.micro, color: colors.textMuted },
  owned: { ...typography.callout, color: colors.textMuted },
  rules: {
    ...typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  prices: { flexDirection: 'row', gap: spacing.md },
  price: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    gap: spacing.xxs,
  },
  priceLabel: { ...typography.overline, color: colors.textMuted },
  priceValue: { ...typography.title, color: colors.amount, ...typography.numeric },
  priceNone: { color: colors.textMuted },
  footnote: { ...typography.caption, fontWeight: '400', color: colors.textMuted },
});
