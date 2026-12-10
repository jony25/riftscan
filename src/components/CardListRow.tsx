import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, rarityColors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import { CardImage } from './CardImage';
import { Icon } from './ui/Icon';

interface Props {
  card: Card;
  onPress: (card: Card) => void;
  /** “+” button to add the card to the collection. */
  onAdd?: (card: Card) => void;
  /** Copies owned: shows a “×N” badge next to the name when > 0. */
  owned?: number;
}

/** List row: thumbnail, name, set/rarity, normal and foil prices, and a “+” button. */
export function CardListRow({ card, onPress, onAdd, owned = 0 }: Props) {
  return (
    <Pressable
      onPress={() => onPress(card)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, ${card.setCode} ${card.collectorNumber}`}>
      <CardImage card={card} width={52} />
      <View style={styles.info}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {card.name}
          </Text>
          {owned > 0 && (
            <View style={styles.owned} accessibilityLabel={t.card.owned(owned)}>
              <Text style={styles.ownedText}>×{owned}</Text>
            </View>
          )}
        </View>
        <View style={styles.metaRow}>
          <View style={[styles.dot, { backgroundColor: rarityColors[card.rarity] }]} />
          <Text style={styles.meta} numberOfLines={1}>
            {t.labels.rarity[card.rarity]} · {card.setCode} #{card.collectorNumber}
          </Text>
        </View>
      </View>
      <View style={styles.prices}>
        <Text style={styles.price}>{formatCents(card.priceNormalCents ?? card.priceFoilCents)}</Text>
        {card.priceNormalCents != null && card.priceFoilCents != null && (
          <Text style={styles.foil}>
            {t.common.foil} {formatCents(card.priceFoilCents)}
          </Text>
        )}
        {card.priceNormalCents == null && card.priceFoilCents != null && (
          <Text style={styles.foil}>{t.card.foilOnly}</Text>
        )}
      </View>
      {onAdd && (
        <Pressable
          onPress={() => onAdd(card)}
          hitSlop={8}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t.card.addToCollectionLabel(card.name)}>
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
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { ...typography.subtitle, color: colors.text, flexShrink: 1 },
  owned: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: colors.successMuted },
  ownedText: { fontSize: 11, fontWeight: '800', color: colors.success },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { ...typography.caption, color: colors.textMuted, flexShrink: 1 },
  prices: { alignItems: 'flex-end', gap: 2 },
  price: { ...typography.callout, fontWeight: '700', color: colors.amount, ...typography.numeric },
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
