import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { referencePriceCents } from '@/db/repositories/prices.repo';
import { colors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCentsShort } from '@/utils/currency';

import { CardImage } from './CardImage';
import { PressableScale } from './ui/PressableScale';
import { PriceChangeBadge } from './ui/PriceChangeBadge';

interface Props {
  card: Card;
  onPress: (card: Card) => void;
  width?: number;
  /** Price change to show (trends). */
  change?: number;
  /** Price to show; defaults to the card's reference price. */
  priceCents?: number | null;
}

/** Vertical tile for carousels: image, name, set and price. */
export function CardTile({ card, onPress, width = 128, change, priceCents }: Props) {
  const price = priceCents !== undefined ? priceCents : referencePriceCents(card);
  return (
    <PressableScale
      onPress={() => onPress(card)}
      style={[styles.tile, { width }]}
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, ${formatCentsShort(price)}`}>
      <CardImage card={card} width={width} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {card.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {card.setCode} · #{card.collectorNumber}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatCentsShort(price)}</Text>
          {change != null && <PriceChangeBadge change={change} compact />}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: { gap: spacing.sm },
  info: { gap: 2 },
  name: { ...typography.callout, fontWeight: '600', color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: 2,
  },
  price: { ...typography.callout, fontWeight: '700', color: colors.amount, ...typography.numeric },
});
