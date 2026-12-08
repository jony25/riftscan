import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, labels, radius, rarityColors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import { CardImage } from './CardImage';
import { Icon } from './ui/Icon';

interface Props {
  card: Card;
  onPress: (card: Card) => void;
  /** Botón «+» para añadir a la colección. */
  onAdd?: (card: Card) => void;
}

/** Fila de lista: miniatura, nombre, set/rareza, precios normal y foil, y botón «+». */
export function CardListRow({ card, onPress, onAdd }: Props) {
  return (
    <Pressable
      onPress={() => onPress(card)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, ${card.setCode} ${card.collectorNumber}`}>
      <CardImage card={card} width={52} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {card.name}
        </Text>
        <View style={styles.metaRow}>
          <View style={[styles.dot, { backgroundColor: rarityColors[card.rarity] }]} />
          <Text style={styles.meta} numberOfLines={1}>
            {labels.rarity[card.rarity]} · {card.setCode} #{card.collectorNumber}
          </Text>
        </View>
      </View>
      <View style={styles.prices}>
        <Text style={styles.price}>{formatCents(card.priceNormalCents ?? card.priceFoilCents)}</Text>
        {card.priceNormalCents != null && card.priceFoilCents != null && (
          <Text style={styles.foil}>Foil {formatCents(card.priceFoilCents)}</Text>
        )}
        {card.priceNormalCents == null && card.priceFoilCents != null && <Text style={styles.foil}>Solo foil</Text>}
      </View>
      {onAdd && (
        <Pressable
          onPress={() => onAdd(card)}
          hitSlop={8}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Añadir ${card.name} a la colección`}>
          <Icon name="add" size={20} color={colors.onPrimary} />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.75 },
  info: { flex: 1, gap: 4 },
  name: { ...typography.subtitle, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { ...typography.caption, color: colors.textMuted, flexShrink: 1 },
  prices: { alignItems: 'flex-end', gap: 2 },
  price: { ...typography.callout, fontWeight: '700', color: colors.primary, ...typography.numeric },
  foil: { ...typography.caption, color: colors.textMuted, ...typography.numeric },
  add: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
});
