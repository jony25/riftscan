import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { FilterButton, FilterPanel, FilterRow, ViewModeToggle, type ViewMode } from '@/components/ui/FilterControls';
import { SearchField } from '@/components/ui/SearchField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { CollectionFilters as Filters } from '@/db/repositories/collection.repo';
import { t } from '@/i18n';
import { domainColors, rarityColors, spacing } from '@/theme';
import { DOMAINS, RARITIES, type CardSet } from '@/types/domain';

interface Props {
  filters: Filters;
  onChange: (next: Filters) => void;
  sets: CardSet[];
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}

type Sort = NonNullable<Filters['sort']>;

const SORTS: readonly { value: Sort; label: string }[] = [
  { value: 'recent', label: t.collection.sortRecent },
  { value: 'value', label: t.collection.sortValue },
  { value: 'name', label: t.collection.sortName },
];

/**
 * Search + filters button (set, rarity, domain; collapsible) + sort and view mode.
 * Tapping an active chip clears it.
 */
export function CollectionFilters({ filters, onChange, sets, viewMode, onViewModeChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const activeCount = [filters.setCode, filters.rarity, filters.domain].filter(Boolean).length;

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <SearchField
          value={filters.query ?? ''}
          onChangeText={(query) => set({ query })}
          placeholder={t.collection.searchPlaceholder}
          style={styles.flex}
        />
        <FilterButton expanded={expanded} activeCount={activeCount} onPress={() => setExpanded((e) => !e)} />
      </View>

      {expanded && (
        <FilterPanel
          onClear={
            activeCount > 0 ? () => set({ setCode: undefined, rarity: undefined, domain: undefined }) : undefined
          }>
          <FilterRow label={t.filters.set}>
            {sets.map((s) => (
              <Chip
                key={s.code}
                label={s.code}
                selected={filters.setCode === s.code}
                onPress={() => set({ setCode: filters.setCode === s.code ? undefined : s.code })}
              />
            ))}
          </FilterRow>
          <FilterRow label={t.filters.rarity}>
            {RARITIES.map((r) => (
              <Chip
                key={r}
                label={t.labels.rarity[r]}
                accent={rarityColors[r]}
                selected={filters.rarity === r}
                onPress={() => set({ rarity: filters.rarity === r ? undefined : r })}
              />
            ))}
          </FilterRow>
          <FilterRow label={t.filters.domain}>
            {DOMAINS.map((d) => (
              <Chip
                key={d}
                label={t.labels.domain[d]}
                accent={domainColors[d]}
                selected={filters.domain === d}
                onPress={() => set({ domain: filters.domain === d ? undefined : d })}
              />
            ))}
          </FilterRow>
        </FilterPanel>
      )}

      <View style={styles.toolbar}>
        <SegmentedControl options={SORTS} value={filters.sort ?? 'recent'} onChange={(sort) => set({ sort })} />
        <ViewModeToggle value={viewMode} onChange={onViewModeChange} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.md },
  flex: { flex: 1 },
  searchRow: { flexDirection: 'row', gap: spacing.sm },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
