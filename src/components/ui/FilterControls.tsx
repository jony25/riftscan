import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import { selectionHaptic } from '@/utils/haptics';

import { Icon, type IconName } from './Icon';

export type ViewMode = 'grid' | 'list';

/** Square button next to the search field that shows/hides the filter panel. */
export function FilterButton({
  expanded,
  activeCount,
  onPress,
}: {
  expanded: boolean;
  activeCount: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterButton,
        (expanded || activeCount > 0) && styles.filterButtonOn,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={t.filters.button(activeCount)}>
      <Icon name="filter" size={22} color={activeCount > 0 ? colors.primary : colors.textSecondary} />
      {activeCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{activeCount}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Panel with one row of chips per filter, and "Clear filters" when any is active. */
export function FilterPanel({ children, onClear }: { children: ReactNode; onClear?: () => void }) {
  return (
    <View style={styles.panel}>
      {children}
      {onClear && (
        <Pressable onPress={onClear} hitSlop={8} accessibilityRole="button" style={styles.clear}>
          <Text style={styles.clearText}>{t.filters.clear}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Labelled row of chips that scrolls sideways. */
export function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {children}
      </ScrollView>
    </View>
  );
}

/** Grid / list switch. */
export function ViewModeToggle({ value, onChange }: { value: ViewMode; onChange: (mode: ViewMode) => void }) {
  const select = (mode: ViewMode) => {
    if (mode === value) return;
    selectionHaptic();
    onChange(mode);
  };
  return (
    <View style={styles.viewToggle}>
      <ViewButton icon="grid" label={t.filters.grid} selected={value === 'grid'} onPress={() => select('grid')} />
      <ViewButton icon="list" label={t.filters.list} selected={value === 'list'} onPress={() => select('list')} />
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
      accessibilityLabel={t.filters.viewLabel(label)}
      accessibilityState={{ selected }}>
      <Icon name={icon} size={18} color={selected ? colors.text : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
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
  viewToggle: {
    flexDirection: 'row',
    gap: 2,
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  viewButton: { paddingHorizontal: spacing.sm + 2, paddingVertical: 5, borderRadius: radius.pill },
  viewButtonOn: { backgroundColor: colors.surfaceRaised },
});
