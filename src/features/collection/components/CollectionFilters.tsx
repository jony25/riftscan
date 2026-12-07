import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import type { CollectionFilters as Filters } from '@/db/repositories/collection.repo';
import { colors, domainColors, labels, radius, rarityColors, spacing, typography } from '@/theme';
import { DOMAINS, RARITIES, type CardSet } from '@/types/domain';

export type ViewMode = 'grid' | 'list';

interface Props {
  filters: Filters;
  onChange: (next: Filters) => void;
  sets: CardSet[];
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}

const SORTS: { key: NonNullable<Filters['sort']>; label: string }[] = [
  { key: 'recent', label: 'Recientes' },
  { key: 'value', label: 'Valor' },
  { key: 'name', label: 'Nombre' },
];

/** Buscador + chips de set, rareza y dominio + orden y vista. Tocar un chip activo lo quita. */
export function CollectionFilters({ filters, onChange, sets, viewMode, onViewModeChange }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  return (
    <View style={styles.container}>
      <TextInput
        value={filters.query ?? ''}
        onChangeText={(query) => set({ query })}
        placeholder="Buscar por nombre…"
        placeholderTextColor={colors.textMuted}
        style={styles.search}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
        accessibilityLabel="Buscar en la colección"
      />

      <Row label="Set">
        {sets.map((s) => (
          <Chip
            key={s.code}
            label={s.code}
            selected={filters.setCode === s.code}
            onPress={() => set({ setCode: filters.setCode === s.code ? undefined : s.code })}
          />
        ))}
      </Row>
      <Row label="Rareza">
        {RARITIES.map((r) => (
          <Chip
            key={r}
            label={labels.rarity[r]}
            accent={rarityColors[r]}
            selected={filters.rarity === r}
            onPress={() => set({ rarity: filters.rarity === r ? undefined : r })}
          />
        ))}
      </Row>
      <Row label="Dominio">
        {DOMAINS.map((d) => (
          <Chip
            key={d}
            label={labels.domain[d]}
            accent={domainColors[d]}
            selected={filters.domain === d}
            onPress={() => set({ domain: filters.domain === d ? undefined : d })}
          />
        ))}
      </Row>
      <Row label="Orden">
        {SORTS.map((s) => (
          <Chip
            key={s.key}
            label={s.label}
            selected={(filters.sort ?? 'recent') === s.key}
            onPress={() => set({ sort: s.key })}
          />
        ))}
        <View style={styles.divider} />
        <Chip label="▦ Cuadrícula" selected={viewMode === 'grid'} onPress={() => onViewModeChange('grid')} />
        <Chip label="☰ Lista" selected={viewMode === 'list'} onPress={() => onViewModeChange('list')} />
      </Row>
    </View>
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
  container: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  search: {
    ...typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: { ...typography.caption, color: colors.textMuted, width: 56 },
  chips: { gap: spacing.xs, paddingRight: spacing.lg, alignItems: 'center' },
  divider: { width: 1, height: 18, backgroundColor: colors.border, marginHorizontal: spacing.xs },
});
