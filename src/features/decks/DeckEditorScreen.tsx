import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import { useDeckEditor } from './hooks/useDeckEditor';

/** Import or edit a deck by pasting its list (Cardmarket, Piltover Archive, any deckbuilder). */
export function DeckEditorScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const deckId = params.id ? Number(params.id) : null;
  const editor = useDeckEditor(deckId);
  const { preview } = editor;

  const onSave = () => {
    editor.save().then(
      (id) => {
        if (deckId != null) router.back();
        else router.replace({ pathname: '/deck/[id]', params: { id: String(id) } });
      },
      (e: unknown) => {
        console.warn('[deck-editor] save failed', e);
        Alert.alert(t.decks.saveFailed);
      },
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: deckId != null ? t.decks.editorEdit : t.decks.editorNew }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>{t.decks.nameLabel}</Text>
        <TextInput
          value={editor.name}
          onChangeText={editor.setName}
          placeholder={t.decks.namePlaceholder}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          maxLength={80}
          returnKeyType="next"
          selectionColor={colors.primary}
          accessibilityLabel={t.decks.nameLabel}
        />

        <Text style={styles.label}>{t.decks.listLabel}</Text>
        <TextInput
          value={editor.text}
          onChangeText={editor.setText}
          placeholder={t.decks.listPlaceholder}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, styles.list]}
          multiline
          textAlignVertical="top"
          autoCorrect={false}
          autoCapitalize="none"
          spellCheck={false}
          selectionColor={colors.primary}
          accessibilityLabel={t.decks.listLabel}
        />
        <Text style={styles.hint}>{t.decks.listHint}</Text>

        <View style={styles.preview}>
          {!editor.ready ? (
            <ActivityIndicator color={colors.primary} />
          ) : preview.lines === 0 ? (
            <Text style={styles.hint}>{t.decks.previewEmpty}</Text>
          ) : (
            <>
              <View style={styles.previewRow}>
                <Icon
                  name={preview.unresolved.length ? 'warning' : 'check'}
                  size={18}
                  color={preview.unresolved.length ? colors.warning : colors.success}
                />
                <Text style={styles.previewText}>
                  {t.decks.preview(preview.cards, preview.recognized, preview.lines)}
                </Text>
              </View>
              {preview.unresolved.length > 0 && (
                <View style={styles.unresolved}>
                  <Text style={styles.hint}>{t.decks.previewUnresolved}</Text>
                  {preview.unresolved.slice(0, 20).map((l, i) => (
                    <Text key={`${i}-${l.rawName}`} style={styles.unresolvedLine} numberOfLines={1}>
                      {l.quantity} {l.rawName}
                    </Text>
                  ))}
                  {preview.unresolved.length > 20 && <Text style={styles.unresolvedLine}>…</Text>}
                </View>
              )}
            </>
          )}
        </View>

        <Button
          label={deckId != null ? t.decks.saveChanges : t.decks.save}
          onPress={onSave}
          disabled={!editor.canSave}
          loading={editor.saving}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  label: { ...typography.overline, color: colors.textSecondary, marginTop: spacing.sm },
  input: {
    ...typography.body,
    color: colors.text,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  list: {
    minHeight: 240,
    maxHeight: 420,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 14,
  },
  hint: { ...typography.caption, color: colors.textMuted, lineHeight: 17 },
  preview: {
    gap: spacing.sm,
    padding: spacing.md,
    marginVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  previewText: { ...typography.callout, color: colors.text, flex: 1 },
  unresolved: { gap: 2 },
  unresolvedLine: { ...typography.caption, color: colors.warning },
});
