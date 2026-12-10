import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, spacing, typography } from '@/theme';

import { Icon } from './Icon';

interface Props {
  title: string;
  subtitle?: string | null;
  actionLabel?: string;
  onAction?: () => void;
}

/** Title of a section inside a screen, with an optional "See all"-style link on the right. */
export function SectionHeader({ title, subtitle, actionLabel, onAction }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.titles}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction && (
        <Pressable
          onPress={onAction}
          hitSlop={12}
          accessibilityRole="button"
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Icon name="chevron" size={16} color={colors.primary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md },
  titles: { flex: 1, gap: 2 },
  title: { ...typography.section, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingBottom: 2 },
  pressed: { opacity: 0.6 },
  actionText: { ...typography.callout, fontWeight: '600', color: colors.primary },
});
