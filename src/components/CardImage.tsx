import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { CARD_ASPECT_RATIO, colors, domainColors, radius, rarityColors, spacing } from '@/theme';
import type { Card } from '@/types/domain';

interface Props {
  card: Pick<Card, 'name' | 'imageUrl' | 'rarity' | 'domain' | 'id'>;
  width: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Imagen de la carta en proporción 63×88. Sin `imageUrl` (catálogo demo) pinta un
 * marcador con el color del dominio, el borde de la rareza y el nombre.
 */
export function CardImage({ card, width, style }: Props) {
  const height = width / CARD_ASPECT_RATIO;
  const small = width < 120;
  return (
    <View
      style={[
        styles.frame,
        { width, height, borderColor: card.imageUrl ? colors.border : rarityColors[card.rarity] },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel={card.name}>
      {card.imageUrl ? (
        <Image source={card.imageUrl} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.placeholder, { backgroundColor: `${domainColors[card.domain]}26` }]}>
          <View style={[styles.art, { backgroundColor: `${domainColors[card.domain]}55` }]} />
          <Text style={[styles.name, small && styles.nameSmall]} numberOfLines={small ? 2 : 3}>
            {card.name}
          </Text>
          {!small && <Text style={styles.id}>{card.id}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  placeholder: { flex: 1, padding: spacing.sm, gap: spacing.sm },
  art: { flex: 1, borderRadius: radius.sm },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  nameSmall: { fontSize: 11 },
  id: { fontSize: 11, color: colors.textMuted },
});
