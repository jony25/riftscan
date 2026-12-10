import { Pressable, StyleSheet, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, rarityColors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import type { DeckLineProgress } from '../deckProgress';

interface Props {
  line: DeckLineProgress;
  /** Opens the quick add sheet for this card. */
  onPress: (card: Card) => void;
}

/**
 * A deck card: how many you own of how many the deck needs, and the printings you have
 * (set, number, foil) so you can find them in your binder.
 */
export function DeckCardRow({ line, onPress }: Props) {
  const { entry, owned, printings } = line;
  const card = entry.card;
  if (!card) return null;
  const status = owned >= entry.quantity ? 'done' : owned > 0 ? 'partial' : 'none';
  const price = card.priceNormalCents ?? card.priceFoilCents;

  return (
    <Pressable
      onPress={() => onPress(card)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={t.decks.lineLabel(card.name, owned, entry.quantity)}>
      <CardImage card={card} width={44} style={status === 'none' && styles.dimmed} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {card.name}
        </Text>
        <View style={styles.metaRow}>
          <View style={[styles.dot, { backgroundColor: rarityColors[card.rarity] }]} />
          <Text style={styles.meta} numberOfLines={1}>
            {card.setCode} #{card.collectorNumber}
            {price != null ? ` · ${formatCents(price)}` : ''}
          </Text>
        </View>
        {printings.length > 0 && (
          <Text style={styles.printings} numberOfLines={2}>
            {t.decks.youHave}:{' '}
            {printings
              .map((p) => `${p.setCode}-${p.collectorNumber}${p.isFoil ? ' ✦' : ''} ×${p.quantity}`)
              .join(' · ')}
          </Text>
        )}
      </View>
      <View style={[styles.count, styles[status]]}>
        <Text style={[styles.countText, styles[`${status}Text`]]}>
          {owned}/{entry.quantity}
        </Text>
      </View>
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
  dimmed: { opacity: 0.55 },
  info: { flex: 1, gap: 3 },
  name: { ...typography.subtitle, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { ...typography.caption, color: colors.textMuted, flexShrink: 1, ...typography.numeric },
  printings: { ...typography.caption, color: colors.success },
  count: {
    minWidth: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  countText: { ...typography.callout, fontWeight: '800', ...typography.numeric },
  done: { backgroundColor: colors.successMuted },
  doneText: { color: colors.success },
  partial: { backgroundColor: 'rgba(245, 185, 66, 0.14)' },
  partialText: { color: colors.warning },
  none: { backgroundColor: colors.dangerMuted },
  noneText: { color: colors.danger },
});
