import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LegalNotice } from '@/components/LegalNotice';
import { Button } from '@/components/ui/Button';
import type { ViewMode } from '@/components/ui/FilterControls';
import { Icon } from '@/components/ui/Icon';
import type { CollectionFilters as Filters } from '@/db/repositories/collection.repo';
import { BackupSheet } from '@/features/backup/BackupSheet';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import { CollectionFilters } from './components/CollectionFilters';
import { CollectionGrid } from './components/CollectionGrid';
import { TotalValueHeader } from './components/TotalValueHeader';
import { useCollection } from './hooks/useCollection';

export function CollectionScreen() {
  const insets = useSafeAreaInsets();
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
        <Icon name="collection" size={32} color={colors.primary} />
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
          <View style={{ paddingTop: insets.top + spacing.md }}>
            <View style={styles.titleRow}>
              <View style={styles.flex}>
                <Text style={styles.overline}>RiftScan</Text>
                <Text style={styles.title} accessibilityRole="header">
                  {t.collection.title}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.backup.button}
                hitSlop={8}
                onPress={() => setBackupOpen(true)}
                style={({ pressed }) => [styles.backupButton, pressed && styles.pressed]}>
                <Icon name="backup" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  backupButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: spacing.xs,
  },
  pressed: { opacity: 0.7 },
  overline: { ...typography.overline, color: colors.primary },
  title: { ...typography.display, color: colors.text },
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
  muted: { ...typography.callout, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
  emptyActions: { flexDirection: 'row', gap: spacing.md, alignSelf: 'stretch', marginTop: spacing.sm },
});
