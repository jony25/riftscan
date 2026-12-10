import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, typography } from '@/theme';

import { Text } from './Text';

interface Props {
  title: string;
  /** Small line under the title. */
  subtitle?: string | null;
  /** Drawn before the title (Home's brand mark). */
  leading?: ReactNode;
  /** Right side: an action button or a status. */
  accessory?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Large title at the top of a tab, below the status bar. Every tab uses it, so they line up. */
export function ScreenHeader({ title, subtitle, leading, accessory, style }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.lg }, style]}>
      <View style={styles.titleRow}>
        {leading}
        <View style={styles.titles}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {accessory}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titles: { flex: 1 },
  title: { ...typography.display, color: colors.text },
  subtitle: { ...typography.callout, color: colors.textMuted, ...typography.numeric },
});
