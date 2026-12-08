import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SearchField } from '@/components/ui/SearchField';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { CollectionFilters as Filters } from '@/db/repositories/collection.repo';
import { t } from '@/i18n';
import { colors, domainColors, radius, rarityColors, spacing, typography } from '@/theme';
import { DOMAINS, RARITIES, type CardSet } from '@/types/domain';

export type ViewMode = 'grid' | 'list';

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
        <Pressable
          onPress={() => setExpanded((e) => !e)}
          style={({ pressed }) => [styles.filterButton, (expanded || activeCount > 0) && styles.filterButtonOn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={t.collection.filtersLabel(activeCount)}>
          <Icon name="filter" size={22} color={activeCount > 0 ? colors.primary : colors.textSecondary} />
          {activeCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{activeCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {expanded && (
        <View style={styles.panel}>
          <Row label={t.collection.set}>
            {sets.map((s) => (
              <Chip
                key={s.code}
                label={s.code}
                selected={filters.setCode === s.code}
                onPress={() => set({ setCode: filters.setCode === s.code ? undefined : s.code })}
              />
            ))}
          </Row>
          <Row label={t.collection.rarity}>
            {RARITIES.map((r) => (
              <Chip
                key={r}
                label={t.labels.rarity[r]}
                accent={rarityColors[r]}
                selected={filters.rarity === r}
                onPress={() => set({ rarity: filters.rarity === r ? undefined : r })}
              />
            ))}
          </Row>
          <Row label={t.collection.domain}>
            {DOMAINS.map((d) => (
              <Chip
                key={d}
                label={t.labels.domain[d]}
                accent={domainColors[d]}
                selected={filters.domain === d}
                onPress={() => set({ domain: filters.domain === d ? undefined : d })}
              />
            ))}
          </Row>
          {activeCount > 0 && (
            <Pressable
              onPress={() => set({ setCode: undefined, rarity: undefined, domain: undefined })}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.clear}>
              <Text style={styles.clearText}>{t.collection.clearFilters}</Text>
            </Pressable>
          )}
        </View>
      )}

      <View style={styles.toolbar}>
        <SegmentedControl options={SORTS} value={filters.sort ?? 'recent'} onChange={(sort) => set({ sort })} />
        <View style={styles.viewToggle}>
          <ViewButton icon="grid" label={t.collection.grid} selected={viewMode === 'grid'} onPress={() => onViewModeChange('grid')} />
          <ViewButton icon="list" label={t.collection.list} selected={viewMode === 'list'} onPress={() => onViewModeChange('list')} />
        </View>
      </View>
    </View>
  );
}

function ViewButton({
  icon,
  label,
  selected,
  onPress,
}: {
  icon: IconName;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={[styles.viewButton, selected && styles.viewButtonOn]}
      accessibilityRole="button"
      accessibilityLabel={t.collection.viewLabel(label)}
      accessibilityState={{ selected }}>
      <Icon name={icon} size={18} color={selected ? colors.text : colors.textMuted} />
    </Pressable>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.md },
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  searchRow: { flexDirection: 'row', gap: spacing.sm },
  filterButton: {
    width: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  filterButtonOn: { borderColor: colors.primary },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: colors.onPrimary },
  panel: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: { ...typography.caption, color: colors.textMuted, width: 56 },
  chips: { gap: spacing.xs, paddingRight: spacing.lg, alignItems: 'center' },
  clear: { alignSelf: 'flex-end', paddingTop: spacing.xs },
  clearText: { ...typography.callout, color: colors.primary },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  viewToggle: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt },
  viewButton: { paddingHorizontal: spacing.sm + 2, paddingVertical: 5, borderRadius: radius.pill },
  viewButtonOn: { backgroundColor: colors.surfaceRaised },
});
