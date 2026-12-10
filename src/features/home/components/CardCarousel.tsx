import { FlatList, StyleSheet, View } from 'react-native';

import { CardTile } from '@/components/CardTile';
import { Skeleton } from '@/components/ui/Skeleton';
import { CARD_ASPECT_RATIO, cardCornerRadius, spacing } from '@/theme';
import type { Card } from '@/types/domain';

export interface CarouselItem {
  card: Card;
  change?: number;
  priceCents?: number | null;
}

interface Props {
  items: CarouselItem[];
  onPress: (card: Card) => void;
  loading?: boolean;
}

const TILE_WIDTH = 124;
const SKELETON_COUNT = 4;

/** Horizontal card carousel (trends, most valuable). */
export function CardCarousel({ items, onPress, loading = false }: Props) {
  if (loading) {
    return (
      <View style={[styles.content, styles.row]}>
        {Array.from({ length: SKELETON_COUNT }, (_, i) => (
          <View key={i} style={styles.skeleton}>
            <Skeleton
              width={TILE_WIDTH}
              height={TILE_WIDTH / CARD_ASPECT_RATIO}
              borderRadius={cardCornerRadius(TILE_WIDTH)}
            />
            <Skeleton width={TILE_WIDTH * 0.8} height={12} borderRadius={4} />
            <Skeleton width={TILE_WIDTH * 0.5} height={12} borderRadius={4} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => item.card.id}
      renderItem={({ item }) => (
        <CardTile
          card={item.card}
          change={item.change}
          priceCents={item.priceCents}
          width={TILE_WIDTH}
          onPress={onPress}
        />
      )}
      contentContainerStyle={styles.content}
      ItemSeparatorComponent={Separator}
      showsHorizontalScrollIndicator={false}
      initialNumToRender={4}
      windowSize={5}
    />
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md, overflow: 'hidden' },
  separator: { width: spacing.md },
  skeleton: { gap: spacing.sm },
});
