import { Pressable, StyleSheet, Text, View } from 'react-native';

import { referencePriceCents } from '@/db/repositories/prices.repo';
import { colors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCentsShort } from '@/utils/currency';

import { CardImage } from './CardImage';
import { PriceChangeBadge } from './ui/PriceChangeBadge';

interface Props {
  card: Card;
  onPress: (card: Card) => void;
  width?: number;
  /** Variación de precio a mostrar (tendencias). */
  change?: number;
  /** Precio a mostrar; por defecto el de referencia de la carta. */
  priceCents?: number | null;
}

/** Tarjeta vertical para carruseles: imagen, nombre, set y precio. */
export function CardTile({ card, onPress, width = 128, change, priceCents }: Props) {
  const price = priceCents !== undefined ? priceCents : referencePriceCents(card);
  return (
    <Pressable
      onPress={() => onPress(card)}
      style={({ pressed }) => [styles.tile, { width }, pressed && styles.pressed]}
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { gap: spacing.sm },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  info: { gap: 2 },
  name: { ...typography.callout, fontWeight: '600', color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginTop: 2 },
  price: { ...typography.callout, fontWeight: '700', color: colors.primary, ...typography.numeric },
});
