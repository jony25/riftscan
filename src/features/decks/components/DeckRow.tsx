import { Pressable, StyleSheet, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import type { Card, DeckListItem } from '@/types/domain';

import { ProgressBar } from '@/components/ui/ProgressBar';

interface Props {
  deck: DeckListItem;
  cover: Card | undefined;
  onPress: () => void;
}

/** Deck in the list: cover card, name, owned/total and a progress bar. */
export function DeckRow({ deck, cover, onPress }: Props) {
  const missing = deck.totalCards - deck.ownedCards;
  const complete = missing === 0 && deck.totalCards > 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={t.decks.deckLabel(deck.name, deck.ownedCards, deck.totalCards)}>
      {cover ? (
        <CardImage card={cover} width={52} />
      ) : (
        <View style={styles.placeholder}>
          <Icon name="deck" size={24} color={colors.primary} filled />
        </View>
      )}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {deck.name}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{t.decks.progress(deck.ownedCards, deck.totalCards)}</Text>
          <Text style={[styles.badge, complete ? styles.badgeDone : styles.badgeMissing]}>
            {t.decks.missingCount(missing)}
          </Text>
        </View>
        <ProgressBar value={deck.ownedCards} total={deck.totalCards} />
        {deck.unresolvedLines > 0 && (
          <View style={styles.warningRow}>
            <Icon name="warning" size={12} color={colors.warning} />
            <Text style={styles.warning}>{t.decks.unresolved(deck.unresolvedLines)}</Text>
          </View>
        )}
      </View>
      <Icon name="chevron" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.75 },
  placeholder: {
    width: 52,
    height: 72,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryMuted,
  },
  info: { flex: 1, gap: 6 },
  name: { ...typography.headline, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  meta: { ...typography.callout, color: colors.textSecondary, ...typography.numeric },
  badge: {
    ...typography.caption,
    fontWeight: '700',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  badgeDone: { color: colors.success, backgroundColor: colors.successMuted },
  badgeMissing: { color: colors.danger, backgroundColor: colors.dangerMuted },
  warningRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  warning: { ...typography.caption, color: colors.warning },
});
