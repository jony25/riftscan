import type { ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, rarityColors, spacing, typography } from '@/theme';
import type { CollectionEntry } from '@/types/domain';
import { formatCents, formatCentsShort } from '@/utils/currency';

import type { ViewMode } from '@/components/ui/FilterControls';

interface Props {
  entries: CollectionEntry[];
  viewMode: ViewMode;
  onPressEntry: (entry: CollectionEntry) => void;
  header: ReactElement;
  empty: ReactElement;
  footer?: ReactElement;
}

const COLUMNS = 3;

/** Collection as a grid (images) or a list (compact rows). */
export function CollectionGrid({ entries, viewMode, onPressEntry, header, empty, footer }: Props) {
  const { width } = useWindowDimensions();
  const tileWidth = (width - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS;

  return (
    <FlatList
      key={viewMode} // numColumns can't change on the fly
      data={entries}
      numColumns={viewMode === 'grid' ? COLUMNS : 1}
      keyExtractor={(e) => String(e.id)}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
      contentContainerStyle={styles.content}
      renderItem={({ item }) =>
        viewMode === 'grid' ? (
          <PressableScale
            onPress={() => onPressEntry(item)}
            style={{ width: tileWidth }}
            accessibilityRole="button"
            accessibilityLabel={t.collection.entryLabel(item.card.name, item.quantity, item.isFoil)}>
            <View>
              <CardImage card={item.card} width={tileWidth} />
              <View style={styles.qtyBadge}>
                <Text style={styles.qtyText}>×{item.quantity}</Text>
              </View>
              {item.isFoil && (
                <View style={styles.foilBadge}>
                  <Text style={styles.foilText}>✦</Text>
                </View>
              )}
            </View>
            <Text style={styles.tileName} numberOfLines={1}>
              {item.card.name}
            </Text>
            <View style={styles.tileMetaRow}>
              <Text style={styles.tilePrice} numberOfLines={1}>
                {formatCentsShort(item.unitPriceCents)}
              </Text>
              <Text style={styles.tileMeta}>{item.condition}</Text>
            </View>
          </PressableScale>
        ) : (
          <Pressable
            onPress={() => onPressEntry(item)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            accessibilityRole="button">
            <CardImage card={item.card} width={44} />
            <View style={styles.rowInfo}>
              <Text style={styles.rowName} numberOfLines={1}>
                {item.card.name}
                {item.isFoil ? <Text style={styles.foilInline}> ✦</Text> : null}
              </Text>
              <Text style={styles.rowMeta}>
                {item.card.id} ·{' '}
                <Text style={{ color: rarityColors[item.card.rarity] }}>{t.labels.rarity[item.card.rarity]}</Text> ·{' '}
                {item.condition}
              </Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={styles.rowQty}>×{item.quantity}</Text>
              <Text style={styles.rowPrice}>
                {item.unitPriceCents != null ? formatCents(item.unitPriceCents * item.quantity) : '—'}
              </Text>
            </View>
          </Pressable>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl },
  gridRow: { gap: spacing.md, paddingHorizontal: spacing.lg, marginBottom: spacing.lg },
  qtyBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.overlay,
  },
  qtyText: { fontSize: 12, fontWeight: '700', color: colors.text },
  foilBadge: {
    position: 'absolute',
    left: 4,
    top: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  foilText: { fontSize: 12, color: colors.primary },
  tileName: { ...typography.caption, fontWeight: '600', color: colors.text, marginTop: spacing.sm },
  tileMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 1 },
  tilePrice: { ...typography.caption, fontWeight: '700', color: colors.amount, ...typography.numeric, flexShrink: 1 },
  tileMeta: { fontSize: 10, fontWeight: '600', color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  foilInline: { color: colors.primary },
  rowInfo: { flex: 1, gap: 2 },
  rowName: { ...typography.subtitle, color: colors.text },
  rowMeta: { ...typography.caption, color: colors.textMuted },
  rowRight: { alignItems: 'flex-end', gap: 2 },
  rowQty: { ...typography.caption, fontWeight: '700', color: colors.textSecondary },
  rowPrice: { ...typography.callout, fontWeight: '700', color: colors.amount, ...typography.numeric },
});
