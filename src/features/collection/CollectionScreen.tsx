import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LegalNotice } from '@/components/LegalNotice';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { CollectionFilters as Filters } from '@/db/repositories/collection.repo';
import { colors, radius, spacing, typography } from '@/theme';

import { CollectionFilters, type ViewMode } from './components/CollectionFilters';
import { CollectionGrid } from './components/CollectionGrid';
import { TotalValueHeader } from './components/TotalValueHeader';
import { useCollection } from './hooks/useCollection';

export function CollectionScreen() {
  const insets = useSafeAreaInsets();
  const [filters, setFilters] = useState<Filters>({ sort: 'recent' });
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const { entries, summary, sets, loading } = useCollection(filters);
  const filtered = !!(filters.query?.trim() || filters.setCode || filters.rarity || filters.domain);

  const empty = loading ? (
    <View />
  ) : filtered ? (
    <View style={styles.empty}>
      <Icon name="search" size={36} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>Sin coincidencias</Text>
      <Text style={styles.muted}>Ninguna carta de tu colección coincide con la búsqueda o los filtros.</Text>
      <Button label="Quitar filtros" variant="secondary" onPress={() => setFilters({ sort: filters.sort })} />
    </View>
  ) : (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name="collection" size={32} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>Tu colección está vacía</Text>
      <Text style={styles.muted}>Escanea tus cartas o búscalas en Inicio y pulsa «+» para añadirlas.</Text>
      <View style={styles.emptyActions}>
        <Button label="Escanear" onPress={() => router.navigate('/scan')} style={styles.flex} />
        <Button label="Buscar" variant="secondary" onPress={() => router.navigate('/')} style={styles.flex} />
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
            <View style={styles.titleBlock}>
              <Text style={styles.overline}>RiftScan</Text>
              <Text style={styles.title} accessibilityRole="header">
                Colección
              </Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  titleBlock: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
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
