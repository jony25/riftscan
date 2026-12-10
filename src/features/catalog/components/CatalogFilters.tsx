import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { FilterButton, FilterPanel, FilterRow, ViewModeToggle, type ViewMode } from '@/components/ui/FilterControls';
import { SearchField } from '@/components/ui/SearchField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { CatalogFilters as Filters, CatalogSort } from '@/db/repositories/catalog.repo';
import { t } from '@/i18n';
import { colors, domainColors, rarityColors, spacing } from '@/theme';
import { CARD_TYPES, DOMAINS, RARITIES, type CardSet } from '@/types/domain';

interface Props {
  filters: Filters;
  onChange: (next: Filters) => void;
  sets: CardSet[];
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}

const SORTS: readonly { value: CatalogSort; label: string }[] = [
  { value: 'number', label: t.catalog.sortNumber },
  { value: 'price_desc', label: t.catalog.sortPriceDesc },
  { value: 'price_asc', label: t.catalog.sortPriceAsc },
  { value: 'name', label: t.catalog.sortName },
];

/** Filters other than the search and the sort. */
export function activeFilterCount(filters: Filters): number {
  return [filters.setCode, filters.rarity, filters.domain, filters.type, filters.ownership].filter(Boolean).length;
}

/**
 * Search + collapsible filters (set, rarity, domain, type, owned/missing) + sort and view mode.
 * Tapping an active chip clears it.
 */
export function CatalogFilters({ filters, onChange, sets, viewMode, onViewModeChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const activeCount = activeFilterCount(filters);
  // Newest set first, like the default sort.
  const newestFirst = [...sets].reverse();

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <SearchField
          value={filters.query ?? ''}
          onChangeText={(query) => set({ query })}
          placeholder={t.catalog.searchPlaceholder}
          style={styles.flex}
        />
        <FilterButton expanded={expanded} activeCount={activeCount} onPress={() => setExpanded((e) => !e)} />
      </View>

      {expanded && (
        <FilterPanel
          onClear={
            activeCount > 0
              ? () => onChange({ query: filters.query, sort: filters.sort })
              : undefined
          }>
          <FilterRow label={t.filters.set}>
            {newestFirst.map((s) => (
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
          <FilterRow label={t.filters.type}>
            {CARD_TYPES.map((type) => (
              <Chip
                key={type}
                label={t.labels.type[type]}
                selected={filters.type === type}
                onPress={() => set({ type: filters.type === type ? undefined : type })}
              />
            ))}
          </FilterRow>
          <FilterRow label={t.filters.status}>
            <Chip
              label={t.filters.owned}
              accent={colors.success}
              selected={filters.ownership === 'owned'}
              onPress={() => set({ ownership: filters.ownership === 'owned' ? undefined : 'owned' })}
            />
            <Chip
              label={t.filters.missing}
              accent={colors.danger}
              selected={filters.ownership === 'missing'}
              onPress={() => set({ ownership: filters.ownership === 'missing' ? undefined : 'missing' })}
            />
          </FilterRow>
        </FilterPanel>
      )}

      <View style={styles.toolbar}>
        <SegmentedControl options={SORTS} value={filters.sort ?? 'number'} onChange={(sort) => set({ sort })} />
        <ViewModeToggle value={viewMode} onChange={onViewModeChange} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md, gap: spacing.md },
  flex: { flex: 1 },
  searchRow: { flexDirection: 'row', gap: spacing.sm },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
});
