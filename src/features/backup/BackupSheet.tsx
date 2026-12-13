import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { restoreBackup } from '@/db/repositories/backup.repo';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import type { BackupData } from '@/types/backup';

import { exportBackupToFolder, exportCollectionText, pickBackupFile } from './backupFile';
import { BackupError, describeBackup } from './backupFormat';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** After a restore (to reload the collection). */
  onRestored: () => void;
}

type Busy = 'export' | 'text' | 'import' | null;
type Message = { kind: 'ok' | 'error'; text: string } | null;

function confirmRestore(data: BackupData): Promise<boolean> {
  const { copies, decks } = describeBackup(data);
  return new Promise((resolve) =>
    Alert.alert(
      t.backup.confirmTitle,
      t.backup.confirmText(copies, decks),
      [
        { text: t.common.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: t.backup.confirm, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/** Export the collection and decks to a file, or restore them from one. */
export function BackupSheet({ visible, onClose, onRestored }: Props) {
  const db = useSQLiteContext();
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<Message>(null);

  const close = () => {
    setMessage(null);
    onClose();
  };

  const runExport = async () => {
    setBusy('export');
    setMessage(null);
    try {
      const res = await exportBackupToFolder(db);
      if (res.status === 'saved') setMessage({ kind: 'ok', text: t.backup.exported(res.fileName) });
    } catch (e) {
      console.warn('[backup] export failed', e);
      setMessage({ kind: 'error', text: t.backup.exportFailed });
    } finally {
      setBusy(null);
    }
  };

  const runTextExport = async () => {
    setBusy('text');
    setMessage(null);
    try {
      const res = await exportCollectionText(db);
      if (res.status === 'saved') setMessage({ kind: 'ok', text: t.backup.exported(res.fileName) });
    } catch (e) {
      console.warn('[backup] text export failed', e);
      setMessage({ kind: 'error', text: t.backup.exportTextFailed });
    } finally {
      setBusy(null);
    }
  };

  const runImport = async () => {
    setBusy('import');
    setMessage(null);
    try {
      const data = await pickBackupFile();
      if (!data || !(await confirmRestore(data))) return;
      const res = await restoreBackup(db, data);
      onRestored();
      const skipped = res.skippedItems > 0 ? t.backup.skipped(res.skippedItems) : '';
      setMessage({ kind: 'ok', text: t.backup.restored(res.copies, res.decks) + skipped });
    } catch (e) {
      if (e instanceof BackupError) {
        setMessage({ kind: 'error', text: e.code === 'newer' ? t.backup.newer : t.backup.invalid });
      } else {
        console.warn('[backup] restore failed', e);
        setMessage({ kind: 'error', text: t.backup.importFailed });
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
      <Text style={styles.title}>{t.backup.title}</Text>
      <Text style={styles.intro}>{t.backup.intro}</Text>
      <View style={styles.actions}>
        <Action
          icon="upload"
          title={t.backup.export}
          hint={t.backup.exportHint}
          loading={busy === 'export'}
          disabled={busy !== null}
          onPress={() => void runExport()}
        />
        <Action
          icon="download"
          title={t.backup.import}
          hint={t.backup.importHint}
          loading={busy === 'import'}
          disabled={busy !== null}
          onPress={() => void runImport()}
        />
        <Action
          icon="list"
          title={t.backup.exportText}
          hint={t.backup.exportTextHint}
          loading={busy === 'text'}
          disabled={busy !== null}
          onPress={() => void runTextExport()}
        />
      </View>
      {message && (
        <View style={[styles.message, message.kind === 'error' && styles.messageError]}>
          <Icon
            name={message.kind === 'ok' ? 'check' : 'warning'}
            size={18}
            color={message.kind === 'ok' ? colors.success : colors.danger}
          />
          <Text style={styles.messageText}>{message.text}</Text>
        </View>
      )}
    </BottomSheet>
  );
}

interface ActionProps {
  icon: IconName;
  title: string;
  hint: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}

function Action({ icon, title, hint, loading, disabled, onPress }: ActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed, disabled && !loading && styles.dimmed]}>
      <View style={styles.actionIcon}>
        {loading ? <ActivityIndicator color={colors.primary} /> : <Icon name={icon} size={22} color={colors.primary} />}
      </View>
      <View style={styles.actionText}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionHint}>{hint}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.title, color: colors.text },
  intro: { ...typography.callout, color: colors.textSecondary, lineHeight: 20, marginTop: spacing.sm },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.8 },
  dimmed: { opacity: 0.5 },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryMuted,
  },
  actionText: { flex: 1, gap: 2 },
  actionTitle: { ...typography.headline, color: colors.text },
  actionHint: { ...typography.caption, color: colors.textMuted },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.successMuted,
  },
  messageError: { backgroundColor: colors.dangerMuted },
  messageText: { ...typography.callout, color: colors.text, flex: 1 },
});
