import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Stepper } from '@/components/ui/Stepper';
import { addToCollection } from '@/db/repositories/collection.repo';
import { colors, labels, spacing, typography } from '@/theme';
import { CONDITIONS, type Card, type CardCondition } from '@/types/domain';
import { formatCents } from '@/utils/currency';

interface Props {
  card: Card;
  /** Tras guardar: total de copias añadidas en esta operación. */
  onAdded?: (quantity: number) => void;
}

/**
 * Cantidad, estado (NM…DMG) y foil/normal → `addToCollection` (suma si ya existe).
 * Renderizar con `key={card.id}` para que el formulario se reinicie al cambiar de carta.
 */
export function AddToCollectionForm({ card, onAdded }: Props) {
  const db = useSQLiteContext();
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState<CardCondition>('NM');
  const [isFoil, setIsFoil] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const unit = isFoil ? (card.priceFoilCents ?? card.priceNormalCents) : card.priceNormalCents;

  const save = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await addToCollection(db, { cardId: card.id, quantity, condition, isFoil });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setFeedback(`Añadida${quantity > 1 ? `s ${quantity}` : ''} a tu colección ✓`);
      onAdded?.(quantity);
    } catch (e) {
      console.warn('[collection] add failed', e);
      setFeedback('No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.section}>Añadir a colección</Text>

      <View style={styles.row}>
        <Text style={styles.label}>Cantidad</Text>
        <Stepper value={quantity} onChange={setQuantity} />
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>Acabado</Text>
        <View style={styles.chips}>
          <Chip label="Normal" selected={!isFoil} onPress={() => setIsFoil(false)} />
          <Chip label="Foil ✦" selected={isFoil} onPress={() => setIsFoil(true)} />
        </View>
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>Estado · {labels.condition[condition]}</Text>
        <View style={styles.chips}>
          {CONDITIONS.map((c) => (
            <Chip key={c} label={c} selected={condition === c} onPress={() => setCondition(c)} />
          ))}
        </View>
      </View>

      <Button
        label={`+ Añadir a colección${unit != null ? ` · ${formatCents(unit * quantity)}` : ''}`}
        onPress={save}
        loading={saving}
      />
      {feedback && (
        <Text style={[styles.feedback, feedback.endsWith('✓') ? styles.ok : styles.error]} accessibilityLiveRegion="polite">
          {feedback}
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
