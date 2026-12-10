import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LegalNotice } from '@/components/LegalNotice';
import { Button } from '@/components/ui/Button';
import type { ViewMode } from '@/components/ui/FilterControls';
import { Icon } from '@/components/ui/Icon';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBarScrim } from '@/components/ui/StatusBarScrim';
import { Text } from '@/components/ui/Text';
import type { CollectionFilters as Filters } from '@/db/repositories/collection.repo';
import { BackupSheet } from '@/features/backup/BackupSheet';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import { CollectionFilters } from './components/CollectionFilters';
import { CollectionGrid } from './components/CollectionGrid';
import { TotalValueHeader } from './components/TotalValueHeader';
import { useCollection } from './hooks/useCollection';

export function CollectionScreen() {
  const [filters, setFilters] = useState<Filters>({ sort: 'recent' });
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [backupOpen, setBackupOpen] = useState(false);
  const { entries, summary, sets, loading, reload } = useCollection(filters);
  const filtered = !!(filters.query?.trim() || filters.setCode || filters.rarity || filters.domain);

  const empty = loading ? (
    <View />
  ) : filtered ? (
    <View style={styles.empty}>
      <Icon name="search" size={36} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>{t.collection.noMatchesTitle}</Text>
      <Text style={styles.muted}>{t.collection.noMatchesText}</Text>
      <Button label={t.filters.clear} variant="secondary" onPress={() => setFilters({ sort: filters.sort })} />
    </View>
  ) : (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name="collection" size={32} color={colors.primary} filled />
      </View>
      <Text style={styles.emptyTitle}>{t.collection.emptyTitle}</Text>
      <Text style={styles.muted}>{t.collection.emptyText}</Text>
      <View style={styles.emptyActions}>
        <Button label={t.collection.scan} onPress={() => router.navigate('/scan')} style={styles.flex} />
        <Button
          label={t.collection.search}
          variant="secondary"
          onPress={() => router.navigate('/')}
          style={styles.flex}
        />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <CollectionGrid
        entries={entries}
        viewMode={viewMode}
        onPressEntry={(e) => router.push({ pathname: '/card/[id]', params: { id: e.card.id } })}
        header={
          <View>
            <ScreenHeader
              title={t.collection.title}
              accessory={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.backup.button}
                  hitSlop={8}
                  onPress={() => setBackupOpen(true)}
                  style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
                  <Icon name="backup" size={20} color={colors.textSecondary} />
                </Pressable>
              }
            />
            <TotalValueHeader summary={summary} filtered={filtered} loading={loading} />
            <CollectionFilters
              filters={filters}
              onChange={setFilters}
              sets={sets}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          </View>
        }
        empty={empty}
        footer={<LegalNotice />}
      />
      <BackupSheet visible={backupOpen} onClose={() => setBackupOpen(false)} onRestored={reload} />
      <StatusBarScrim />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  pressed: { opacity: 0.7 },
  empty: { alignItems: 'center', gap: spacing.md, padding: spacing.xl, paddingTop: spacing.xxl },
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
  emptyActions: { flexDirection: 'row', gap: spacing.md, alignSelf: 'stretch', marginTop: spacing.sm },
});
