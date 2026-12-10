import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';

import type { ScanHit } from '../scanner/hooks/useCardScanner';
import { AddToCollectionForm } from './AddToCollectionForm';
import { CardDetails } from './CardDetails';
import { useOwnedCount } from './useOwnedCount';

interface Props {
  hit: ScanHit | null;
  /** The user confirms or corrects the card in “Is this the card?”. */
  onChoose: (card: Card) => void;
  /** Close the sheet and go back to scanning. */
  onClose: () => void;
}

/** Scanner result in a bottom sheet: card details, price and “+ Add to collection”. */
export function CardSheet({ hit: liveHit, onChoose, onClose }: Props) {
  // Keep the last result while the sheet animates closed.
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
              <Text style={styles.confirmTitle}>{t.sheet.confirmTitle}</Text>
              <Text style={styles.confirmText}>{t.sheet.confirmText}</Text>
              <View style={styles.candidates}>
                {hit.candidates.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => onChoose(c)}
                    accessibilityRole="button"
                    accessibilityLabel={t.sheet.choose(c.name, c.id)}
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
              {t.sheet.recognizedBy(t.sheet.methods[hit.match.method], Math.round(hit.match.confidence * 100))}
            </Text>
          )}

          <CardDetails card={card} owned={owned} />
          <AddToCollectionForm key={card.id} card={card} onAdded={refresh} />

          <View style={styles.actions}>
            <Button
              label={t.sheet.fullDetails}
              variant="secondary"
              style={styles.action}
              onPress={() => {
                onClose();
                router.push({ pathname: '/card/[id]', params: { id: card.id } });
              }}
            />
            <Button label={t.sheet.scanAnother} variant="secondary" style={styles.action} onPress={onClose} />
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
