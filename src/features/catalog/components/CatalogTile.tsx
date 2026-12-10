import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { referencePriceCents } from '@/db/repositories/prices.repo';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCentsShort } from '@/utils/currency';
import { impactHaptic } from '@/utils/haptics';

interface Props {
  card: Card;
  width: number;
  owned: number;
  onPress: (card: Card) => void;
  /** Long press: quick add. */
  onLongPress: (card: Card) => void;
}

/** Grid cell of the catalog: image with an owned badge, name, price and code. */
export const CatalogTile = memo(function CatalogTile({ card, width, owned, onPress, onLongPress }: Props) {
  const price = formatCentsShort(referencePriceCents(card));
  return (
    <PressableScale
      onPress={() => onPress(card)}
      onLongPress={() => {
        impactHaptic();
        onLongPress(card);
      }}
      delayLongPress={350}
      style={{ width }}
      accessibilityRole="button"
      accessibilityLabel={t.catalog.tileLabel(card.name, price, owned)}
      accessibilityHint={t.catalog.addHint}>
      <View>
        <CardImage card={card} width={width} />
        {owned > 0 && (
          <View style={styles.owned}>
            <Text style={styles.ownedText}>×{owned}</Text>
          </View>
        )}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {card.name}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.price} numberOfLines={1}>
          {price}
        </Text>
        <Text style={styles.code} numberOfLines={1}>
          {card.setCode} {card.collectorNumber}
        </Text>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  owned: {
    position: 'absolute',
    right: 4,
    top: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  ownedText: { fontSize: 11, fontWeight: '800', color: colors.onPrimary },
  name: { ...typography.caption, fontWeight: '600', color: colors.text, marginTop: spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 1 },
  price: { ...typography.caption, fontWeight: '700', color: colors.amount, ...typography.numeric, flexShrink: 1 },
  code: { fontSize: 10, fontWeight: '600', color: colors.textMuted },
});
