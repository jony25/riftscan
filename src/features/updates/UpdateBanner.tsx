import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import type { AppRelease } from './appRelease';

interface Props {
  update: AppRelease;
  currentVersion: string | null;
  /** Download progress (0–1), or null when not downloading. */
  progress: number | null;
  onInstall: () => void;
  onOpenNotes: () => void;
  onDismiss: () => void;
}

/** Home card that offers a newer version published on GitHub. */
export function UpdateBanner({ update, currentVersion, progress, onInstall, onOpenNotes, onDismiss }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.icon}>
          <Icon name="download" size={20} color={colors.primary} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.title}>{t.updates.title(update.version)}</Text>
          {currentVersion && <Text style={styles.text}>{t.updates.text(currentVersion)}</Text>}
        </View>
        <Pressable
          onPress={onDismiss}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.updates.dismiss}
          style={({ pressed }) => pressed && styles.pressed}>
          <Icon name="close" size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      <View style={styles.actions}>
        <Button
          label={progress == null ? t.updates.download : t.updates.downloading(Math.round(progress * 100))}
          onPress={onInstall}
          disabled={progress != null}
          style={styles.flex}
        />
        <Button label={t.updates.whatsNew} onPress={onOpenNotes} variant="secondary" style={styles.flex} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primary,
  },
  top: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryMuted,
  },
  flex: { flex: 1 },
  title: { ...typography.subtitle, color: colors.text, marginBottom: 2 },
  text: { ...typography.callout, color: colors.textSecondary },
  actions: { flexDirection: 'row', gap: spacing.sm },
  pressed: { opacity: 0.6 },
});
