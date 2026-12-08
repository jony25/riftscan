import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Stepper } from '@/components/ui/Stepper';
import { addToCollection } from '@/db/repositories/collection.repo';
import { t } from '@/i18n';
import { colors, spacing, typography } from '@/theme';
import { CONDITIONS, type Card, type CardCondition } from '@/types/domain';
import { formatCents } from '@/utils/currency';

interface Props {
  card: Card;
  /** After saving: number of copies added by this operation. */
  onAdded?: (quantity: number) => void;
}

/**
 * Quantity, condition (NM…DMG) and foil/normal → `addToCollection` (adds up if it already exists).
 * Render it with `key={card.id}` so the form resets when the card changes.
 */
export function AddToCollectionForm({ card, onAdded }: Props) {
  const db = useSQLiteContext();
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState<CardCondition>('NM');
  const [isFoil, setIsFoil] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const unit = isFoil ? (card.priceFoilCents ?? card.priceNormalCents) : card.priceNormalCents;

  const save = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await addToCollection(db, { cardId: card.id, quantity, condition, isFoil });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback({ ok: true, text: t.addForm.added(quantity) });
      onAdded?.(quantity);
    } catch (e) {
      console.warn('[collection] add failed', e);
      setFeedback({ ok: false, text: t.addForm.failed });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.section}>{t.addForm.title}</Text>

      <View style={styles.row}>
        <Text style={styles.label}>{t.common.quantity}</Text>
        <Stepper value={quantity} onChange={setQuantity} />
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>{t.addForm.finish}</Text>
        <View style={styles.chips}>
          <Chip label={t.common.normal} selected={!isFoil} onPress={() => setIsFoil(false)} />
          <Chip label={t.addForm.foil} selected={isFoil} onPress={() => setIsFoil(true)} />
        </View>
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>{t.addForm.condition(t.labels.condition[condition])}</Text>
        <View style={styles.chips}>
          {CONDITIONS.map((c) => (
            <Chip key={c} label={c} selected={condition === c} onPress={() => setCondition(c)} />
          ))}
        </View>
      </View>

      <Button
        label={t.addForm.submit(unit != null ? formatCents(unit * quantity) : null)}
        onPress={save}
        loading={saving}
      />
      {feedback && (
        <Text style={[styles.feedback, feedback.ok ? styles.ok : styles.error]} accessibilityLiveRegion="polite">
          {feedback.text}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  section: { ...typography.subtitle, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  group: { gap: spacing.sm },
  label: { ...typography.caption, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  feedback: { ...typography.caption, textAlign: 'center' },
  ok: { color: colors.success },
  error: { color: colors.danger },
});
