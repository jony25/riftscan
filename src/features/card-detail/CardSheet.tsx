import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { colors, radius, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';

import type { ScanHit } from '../scanner/hooks/useCardScanner';
import { AddToCollectionForm } from './AddToCollectionForm';
import { CardDetails } from './CardDetails';
import { useOwnedCount } from './useOwnedCount';

interface Props {
  hit: ScanHit | null;
  /** El usuario confirma o corrige la carta en «¿Es esta carta?». */
  onChoose: (card: Card) => void;
  /** Cerrar la hoja y volver a escanear. */
  onClose: () => void;
}

const METHOD_LABEL: Record<ScanHit['match']['method'], string> = {
  ocr_code: 'código',
  ocr_name: 'nombre',
  phash: 'ilustración',
  manual: 'elegida por ti',
};

/** Resultado del escáner: ficha, precio y «+ Añadir a colección» en un bottom sheet. */
export function CardSheet({ hit: liveHit, onChoose, onClose }: Props) {
  // Conserva el último resultado mientras la hoja se anima al cerrarse.
  const [lastHit, setLastHit] = useState(liveHit);
  if (liveHit && liveHit !== lastHit) setLastHit(liveHit);
  const hit = liveHit ?? lastHit;
  const card = hit?.card ?? null;
  const { owned, refresh } = useOwnedCount(card?.id ?? null);

  return (
    <BottomSheet visible={!!liveHit} onClose={onClose}>
      {hit && card && (
        <>
          {hit.lowConfidence && hit.candidates.length > 0 ? (
            <View style={styles.confirm}>
              <Text style={styles.confirmTitle}>¿Es esta carta?</Text>
              <Text style={styles.confirmText}>No estoy seguro. Toca la correcta:</Text>
              <View style={styles.candidates}>
                {hit.candidates.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => onChoose(c)}
                    accessibilityRole="button"
                    accessibilityLabel={`Elegir ${c.name} ${c.id}`}
                    style={({ pressed }) => [styles.candidate, pressed && { opacity: 0.7 }]}>
                    <CardImage card={c} width={84} style={c.id === card.id && styles.candidateSelected} />
                    <Text style={styles.candidateName} numberOfLines={2}>
                      {c.name}
                    </Text>
                    <Text style={styles.candidateId}>{c.id}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <Text style={styles.method}>
              Reconocida por {METHOD_LABEL[hit.match.method]} · {Math.round(hit.match.confidence * 100)} %
            </Text>
          )}

          <CardDetails card={card} owned={owned} />
          <AddToCollectionForm key={card.id} card={card} onAdded={refresh} />

          <View style={styles.actions}>
            <Button
              label="Ficha completa"
              variant="secondary"
              style={styles.action}
              onPress={() => {
                onClose();
                router.push({ pathname: '/card/[id]', params: { id: card.id } });
              }}
            />
            <Button label="Escanear otra" variant="secondary" style={styles.action} onPress={onClose} />
          </View>
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  method: { ...typography.caption, color: colors.textMuted },
  confirm: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: `${colors.warning}14`,
  },
  confirmTitle: { ...typography.subtitle, color: colors.warning },
  confirmText: { ...typography.caption, color: colors.textMuted },
  candidates: { flexDirection: 'row', gap: spacing.md },
  candidate: { width: 84, gap: 2 },
  candidateSelected: { borderColor: colors.warning, borderWidth: 3 },
  candidateName: { fontSize: 11, fontWeight: '600', color: colors.text },
  candidateId: { fontSize: 10, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 },
});
