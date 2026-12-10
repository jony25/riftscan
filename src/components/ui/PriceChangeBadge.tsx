import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, typography } from '@/theme';
import { formatChange } from '@/utils/currency';

import { Icon } from './Icon';

/** Price change in green (up) or red (down). */
export function PriceChangeBadge({ change, compact = false }: { change: number; compact?: boolean }) {
  const up = change >= 0;
  const color = up ? colors.success : colors.danger;
  return (
    <View
      style={[styles.badge, { backgroundColor: up ? colors.successMuted : colors.dangerMuted }]}
      accessibilityLabel={up ? t.common.priceUp(formatChange(change)) : t.common.priceDown(formatChange(change))}>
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
