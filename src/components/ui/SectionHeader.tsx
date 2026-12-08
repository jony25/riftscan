import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

import { Icon, type IconName } from './Icon';

interface Props {
  title: string;
  subtitle?: string | null;
  icon?: IconName;
  iconColor?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeader({ title, subtitle, icon, iconColor = colors.primary, actionLabel, onAction }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.titles}>
        <View style={styles.titleRow}>
          {icon && <Icon name={icon} size={18} color={iconColor} />}
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
        </View>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction && (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" style={styles.action}>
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
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.headline, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionText: { ...typography.callout, color: colors.primary },
});
