import type { ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { colors, labels, radius, rarityColors, spacing, typography } from '@/theme';
import type { CollectionEntry } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import type { ViewMode } from './CollectionFilters';

interface Props {
  entries: CollectionEntry[];
  viewMode: ViewMode;
  onPressEntry: (entry: CollectionEntry) => void;
  header: ReactElement;
  empty: ReactElement;
  footer?: ReactElement;
}

const COLUMNS = 3;

/** Colección en cuadrícula (imágenes) o lista (filas compactas). */
export function CollectionGrid({ entries, viewMode, onPressEntry, header, empty, footer }: Props) {
  const { width } = useWindowDimensions();
  const tileWidth = (width - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS;

  return (
    <FlatList
      key={viewMode} // numColumns no puede cambiar en caliente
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
          <Pressable
            onPress={() => onPressEntry(item)}
            style={({ pressed }) => [{ width: tileWidth }, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel={`${item.card.name}, ${item.quantity} copias${item.isFoil ? ', foil' : ''}`}>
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
            <Text style={styles.tileMeta} numberOfLines={1}>
              {item.condition} · {formatCents(item.unitPriceCents)}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => onPressEntry(item)}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            accessibilityRole="button">
            <CardImage card={item.card} width={44} />
            <View style={styles.rowInfo}>
              <Text style={styles.rowName} numberOfLines={1}>
                {item.card.name}
                {item.isFoil ? ' ✦' : ''}
              </Text>
              <Text style={styles.rowMeta}>
                {item.card.id} · <Text style={{ color: rarityColors[item.card.rarity] }}>{labels.rarity[item.card.rarity]}</Text> ·{' '}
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
  tileName: { ...typography.caption, color: colors.text, marginTop: spacing.xs },
  tileMeta: { fontSize: 11, color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowInfo: { flex: 1, gap: 2 },
  rowName: { ...typography.subtitle, color: colors.text },
  rowMeta: { ...typography.caption, color: colors.textMuted },
  rowRight: { alignItems: 'flex-end', gap: 2 },
  rowQty: { ...typography.subtitle, color: colors.text },
  rowPrice: { ...typography.caption, color: colors.primary },
});
