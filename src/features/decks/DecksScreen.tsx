import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBarScrim } from '@/components/ui/StatusBarScrim';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import { DeckRow } from './components/DeckRow';
import { useDecks } from './hooks/useDecks';

/** Decks tab: your imported decklists and how close you are to completing each one. */
export function DecksScreen() {
  const { decks, covers, loading } = useDecks();
  const openEditor = () => router.push('/deck-editor');

  return (
    <View style={styles.container}>
      <FlatList
        data={decks}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListHeaderComponent={
          <ScreenHeader
            title={t.decks.title}
            style={styles.header}
            accessory={
              decks.length > 0 ? (
                <PressableScale
                  onPress={openEditor}
                  accessibilityRole="button"
                  accessibilityLabel={t.decks.newDeck}
                  style={styles.newButton}>
                  <Icon name="add" size={18} color={colors.onPrimary} />
                  <Text style={styles.newButtonText}>{t.decks.newDeckShort}</Text>
                </PressableScale>
              ) : null
            }
          />
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.skeletons}>
              <Skeleton width="100%" height={96} />
              <Skeleton width="100%" height={96} />
            </View>
          ) : (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Icon name="deck" size={32} color={colors.primary} filled />
              </View>
              <Text style={styles.emptyTitle}>{t.decks.emptyTitle}</Text>
              <Text style={styles.muted}>{t.decks.emptyText}</Text>
              <Button label={t.decks.importDeck} onPress={openEditor} style={styles.emptyButton} />
            </View>
          )
        }
        renderItem={({ item }) => (
          <DeckRow
            deck={item}
            cover={item.coverCardId ? covers.get(item.coverCardId) : undefined}
            onPress={() => router.push({ pathname: '/deck/[id]', params: { id: String(item.id) } })}
          />
        )}
      />
      <StatusBarScrim />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  // The list already has the screen gutter.
  header: { paddingHorizontal: 0 },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: 40,
    paddingLeft: spacing.md,
    paddingRight: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  newButtonText: { ...typography.callout, fontWeight: '600', color: colors.onPrimary },
  skeletons: { gap: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.md, padding: spacing.lg, paddingTop: spacing.xxl },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryMuted,
  },
  emptyTitle: { ...typography.headline, color: colors.text },
  muted: { ...typography.callout, color: colors.textMuted, textAlign: 'center' },
  emptyButton: { alignSelf: 'stretch', marginTop: spacing.sm },
});
