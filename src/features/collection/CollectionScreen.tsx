import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import type { CollectionFilters as Filters } from '@/db/repositories/collection.repo';
import { colors, spacing, typography } from '@/theme';

import { CollectionFilters, type ViewMode } from './components/CollectionFilters';
import { CollectionGrid } from './components/CollectionGrid';
import { TotalValueHeader } from './components/TotalValueHeader';
import { useCollection } from './hooks/useCollection';

/** Aviso exigido por la política de Riot para proyectos de fans. */
const LEGAL_NOTICE =
  "RiftScan isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone " +
  'officially involved in producing or managing Riot Games properties. Riot Games, and all associated ' +
  'properties are trademarks or registered trademarks of Riot Games, Inc. Precios orientativos.';

export function CollectionScreen() {
  const [filters, setFilters] = useState<Filters>({ sort: 'recent' });
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const { entries, summary, sets, loading } = useCollection(filters);
  const filtered = !!(filters.query?.trim() || filters.setCode || filters.rarity || filters.domain);

  const empty = loading ? (
    <View />
  ) : filtered ? (
    <View style={styles.empty}>
      <Text style={styles.muted}>Ninguna carta coincide con los filtros.</Text>
      <Button label="Quitar filtros" variant="secondary" onPress={() => setFilters({ sort: filters.sort })} />
    </View>
  ) : (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>Tu colección está vacía</Text>
      <Text style={styles.muted}>Escanea una carta y pulsa «+ Añadir a colección».</Text>
      <Button label="Ir al escáner" onPress={() => router.navigate('/')} />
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
            <TotalValueHeader summary={summary} filtered={filtered} />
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
        footer={
          <Text style={styles.legal}>{LEGAL_NOTICE}</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  empty: { alignItems: 'center', gap: spacing.md, padding: spacing.xl, paddingTop: spacing.xxl },
  emptyTitle: { ...typography.subtitle, color: colors.text },
  muted: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  legal: { fontSize: 10, lineHeight: 14, color: colors.textMuted, opacity: 0.7, padding: spacing.lg, textAlign: 'center' },
});
