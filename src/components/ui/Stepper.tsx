import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label?: string;
}

export function Stepper({ value, onChange, min = 1, max = 99, label = t.common.quantity }: Props) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(e.nativeEvent.actionName === 'increment' ? value + 1 : value - 1)}>
      <StepButton symbol="−" disabled={value <= min} onPress={() => set(value - 1)} />
      <Text style={styles.value}>{value}</Text>
      <StepButton symbol="+" disabled={value >= max} onPress={() => set(value + 1)} />
    </View>
  );
}

function StepButton({ symbol, disabled, onPress }: { symbol: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }, disabled && { opacity: 0.35 }]}>
      <Text style={styles.symbol}>{symbol}</Text>
    </Pressable>
  );
}

const SIZE = 36;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  symbol: { fontSize: 20, fontWeight: '600', color: colors.text },
  value: { ...typography.subtitle, color: colors.text, minWidth: 28, textAlign: 'center' },
});
