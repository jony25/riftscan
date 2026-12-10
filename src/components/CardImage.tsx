import { Image } from 'expo-image';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import {
  CARD_ASPECT_RATIO,
  cardCornerRadius,
  colors,
  domainColors,
  radius,
  rarityColors,
  spacing,
  typography,
} from '@/theme';
import type { Card } from '@/types/domain';
import { cardImageUrl } from '@/utils/imageUrl';

interface Props {
  card: Pick<Card, 'name' | 'imageUrl' | 'rarity' | 'domain' | 'id' | 'type'>;
  width: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Card image in 63×88 proportion. Without `imageUrl` (demo catalog) it draws a placeholder
 * with the domain color, the rarity border and the name. Battlefields are printed sideways and their images are
 * landscape (88×63): they are turned a quarter so the whole card fills the frame instead of being cropped.
 */
export function CardImage({ card, width, style }: Props) {
  const height = width / CARD_ASPECT_RATIO;
  const small = width < 120;
  const borderRadius = cardCornerRadius(width);
  const sideways = card.type === 'Battlefield';
  const imageStyle = sideways
    ? {
        position: 'absolute' as const,
        width: height,
        height: width,
        left: (width - height) / 2,
        top: (height - width) / 2,
        transform: [{ rotate: '90deg' }],
      }
    : StyleSheet.absoluteFill;
  return (
    <View
      style={[
        styles.frame,
        { width, height, borderRadius },
        !card.imageUrl && { borderWidth: 1, borderColor: rarityColors[card.rarity] },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel={card.name}>
      {card.imageUrl ? (
        <Image
          source={cardImageUrl(card.imageUrl, PixelRatio.getPixelSizeForLayoutSize(sideways ? height : width))}
          // Lists recycle their rows: without this a reused row briefly shows the previous card.
          recyclingKey={card.id}
          style={imageStyle}
          contentFit="cover"
          transition={180}
        />
      ) : null}
      {card.imageUrl ? (
        // Faint inner edge: keeps dark card art from melting into the dark background.
        <View style={[styles.outline, { borderRadius }]} />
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
  frame: { overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  outline: {
    ...StyleSheet.absoluteFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    pointerEvents: 'none',
  },
  placeholder: { flex: 1, padding: spacing.sm, gap: spacing.sm },
  art: { flex: 1, borderRadius: radius.sm },
  name: { ...typography.subtitle, fontWeight: '700', color: colors.text },
  nameSmall: { ...typography.micro, fontWeight: '700' },
  id: { ...typography.micro, fontWeight: '500', color: colors.textMuted },
});
