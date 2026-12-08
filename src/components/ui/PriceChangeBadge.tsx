import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, typography } from '@/theme';
import { formatChange } from '@/utils/currency';

import { Icon } from './Icon';

/** Variación de precio en verde (sube) o rojo (baja). */
export function PriceChangeBadge({ change, compact = false }: { change: number; compact?: boolean }) {
  const up = change >= 0;
  const color = up ? colors.success : colors.danger;
  return (
    <View
      style={[styles.badge, { backgroundColor: up ? colors.successMuted : colors.dangerMuted }]}
      accessibilityLabel={`${up ? 'Sube' : 'Baja'} ${formatChange(change)}`}>
      {!compact && <Icon name={up ? 'up' : 'down'} size={13} color={color} />}
      <Text style={[styles.text, { color }]}>{formatChange(change)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  text: { ...typography.caption, fontWeight: '700', ...typography.numeric },
});
