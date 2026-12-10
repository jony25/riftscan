import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { CardListRow } from '@/components/CardListRow';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import { recordScan } from '@/db/repositories/scans.repo';
import { useCardSearch } from '@/features/home/hooks/useCardSearch';
import { t } from '@/i18n';
import { colors, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';

/**
 * Manual identification from the scanner, for cards it can't read: search by name or code,
 * pick one, and it's saved in the scan history as a manual scan before opening its page.
 */
export function ManualSearchScreen() {
  const db = useSQLiteContext();
  const [query, setQuery] = useState('');
  const { active, results, searching } = useCardSearch(query);

  const pick = (card: Card) => {
    recordScan(db, { cardId: card.id, method: 'manual', confidence: 1, rawText: query.trim() || null }).catch(
      (e: unknown) => console.warn('[manual-search] record failed', e),
    );
    router.replace({ pathname: '/card/[id]', params: { id: card.id } });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t.scanner.searchPlaceholder}
          accessibilityLabel={t.scanner.searchTitle}
          autoFocus
        />
        <Text style={styles.hint}>{t.scanner.searchHint}</Text>
      </View>
      <FlatList
        data={results}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <CardListRow card={item} onPress={pick} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          searching ? (
            <ActivityIndicator color={colors.primary} style={styles.empty} />
          ) : active ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{t.home.noResults}</Text>
              <Text style={styles.hint}>{t.home.noResultsHint}</Text>
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: spacing.sm },
  hint: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  empty: { alignItems: 'center', gap: spacing.xs, paddingTop: spacing.xl },
  emptyTitle: { ...typography.headline, color: colors.text },
});
