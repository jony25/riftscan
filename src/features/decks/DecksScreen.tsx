import { router } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import { DeckRow } from './components/DeckRow';
import { useDecks } from './hooks/useDecks';

/** Decks tab: your imported decklists and how close you are to completing each one. */
export function DecksScreen() {
  const insets = useSafeAreaInsets();
  const { decks, covers, loading } = useDecks();
  const openEditor = () => router.push('/deck-editor');

  return (
    <View style={styles.container}>
      <FlatList
        data={decks}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleBlock}>
              <Text style={styles.overline}>RiftScan</Text>
              <Text style={styles.title} accessibilityRole="header">
                {t.decks.title}
              </Text>
            </View>
            {decks.length > 0 && (
              <Button label={`+ ${t.decks.newDeck}`} onPress={openEditor} style={styles.newButton} />
            )}
          </View>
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
                <Icon name="deck" size={32} color={colors.primary} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  header: { paddingBottom: spacing.lg, gap: spacing.lg },
  titleBlock: {},
  overline: { ...typography.overline, color: colors.primary },
  title: { ...typography.display, color: colors.text },
  newButton: { alignSelf: 'stretch' },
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
  muted: { ...typography.callout, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
  emptyButton: { alignSelf: 'stretch', marginTop: spacing.sm },
});
