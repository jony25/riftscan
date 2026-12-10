import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, rarityColors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import { AddToCollectionForm } from './AddToCollectionForm';
import { useOwnedCount } from './useOwnedCount';

interface Props {
  card: Card | null;
  onClose: () => void;
  /** After adding copies (to refresh totals). */
  onAdded?: () => void;
}

/** Quick add from search or trends: card summary, prices and the add form. */
export function QuickAddSheet({ card: liveCard, onClose, onAdded }: Props) {
  // Keep the last card while the sheet animates closed.
  const [lastCard, setLastCard] = useState(liveCard);
  if (liveCard && liveCard !== lastCard) setLastCard(liveCard);
  const card = liveCard ?? lastCard;
  const { owned, refresh } = useOwnedCount(card?.id ?? null);

  return (
    <BottomSheet visible={!!liveCard} onClose={onClose}>
      {card && (
        <>
          <View style={styles.header}>
            <CardImage card={card} width={92} />
            <View style={styles.info}>
              <Text style={styles.name} numberOfLines={2}>
                {card.name}
              </Text>
              <View style={styles.metaRow}>
                <View style={[styles.dot, { backgroundColor: rarityColors[card.rarity] }]} />
                <Text style={styles.meta}>
                  {t.labels.rarity[card.rarity]} · {card.setCode} #{card.collectorNumber}
                </Text>
              </View>
              <View style={styles.prices}>
                <PriceBox label={t.common.normal} cents={card.priceNormalCents} />
                <PriceBox label={t.common.foil} cents={card.priceFoilCents} />
              </View>
              {owned != null && (
                <Text style={[styles.owned, owned > 0 && styles.ownedYes]}>
                  {owned > 0 ? t.card.inCollectionCount(owned) : t.card.notOwned}
                </Text>
              )}
            </View>
          </View>

          <AddToCollectionForm
            key={card.id}
            card={card}
            onAdded={() => {
              refresh();
              onAdded?.();
            }}
          />

          <Button
            label={t.card.fullDetails}
            variant="secondary"
            onPress={() => {
              onClose();
              router.push({ pathname: '/card/[id]', params: { id: card.id } });
            }}
          />
        </>
      )}
    </BottomSheet>
  );
}

function PriceBox({ label, cents }: { label: string; cents: number | null }) {
  return (
    <View style={styles.priceBox}>
      <Text style={styles.priceLabel}>{label}</Text>
      <Text style={[styles.priceValue, cents == null && styles.priceNone]}>{formatCents(cents)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: spacing.lg },
  info: { flex: 1, gap: spacing.sm },
  name: { ...typography.title, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { ...typography.caption, color: colors.textMuted },
  prices: { flexDirection: 'row', gap: spacing.sm },
  priceBox: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  priceLabel: { ...typography.overline, color: colors.textMuted },
  priceValue: { ...typography.headline, color: colors.amount, ...typography.numeric },
  priceNone: { color: colors.textMuted },
  owned: { ...typography.caption, color: colors.textMuted },
  ownedYes: { color: colors.success },
});
