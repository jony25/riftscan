import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radius, spacing, typography } from '@/theme';
import { selectionHaptic } from '@/utils/haptics';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Accent color (e.g. rarity or domain) for the selected state. */
  accent?: string;
}

export function Chip({ label, selected = false, onPress, accent = colors.primary }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={
        onPress &&
        (() => {
          selectionHaptic();
          onPress();
        })
      }
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: `${accent}33`, borderColor: accent },
        pressed && { opacity: 0.7 },
      ]}>
      <Text style={[styles.label, selected && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  label: { ...typography.caption, fontWeight: '600', color: colors.textSecondary },
});
