import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Stepper } from '@/components/ui/Stepper';
import { getCardById } from '@/db/repositories/cards.repo';
import { listCollection, setQuantity } from '@/db/repositories/collection.repo';
import { getPriceHistory, type PricePoint } from '@/db/repositories/prices.repo';
import { usePriceRefresh } from '@/features/prices/usePriceRefresh';
import { colors, labels, radius, spacing, typography } from '@/theme';
import type { Card, CollectionEntry } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import { AddToCollectionForm } from './AddToCollectionForm';
import { CardDetails } from './CardDetails';
import { PriceHistoryChart } from './PriceHistoryChart';

/** Ficha completa (desde la colección o desde el escáner): datos, copias que tienes y añadir más. */
export function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [card, setCard] = useState<Card | null | undefined>(undefined);
  const [owned, setOwned] = useState<CollectionEntry[]>([]);
  const [history, setHistory] = useState<PricePoint[]>([]);
  const { version: priceVersion } = usePriceRefresh({ auto: false });

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getCardById(db, id),
      listCollection(db, { cardId: id, sort: 'name' }),
      getPriceHistory(db, id, 60),
    ]).then(
      ([c, entries, points]) => {
        if (cancelled) return;
        setCard(c);
        setOwned(entries);
        setHistory(points);
      },
      (e: unknown) => console.warn('[card] load failed', e),
    );
    return () => {
      cancelled = true;
    };
  }, [db, id, version, priceVersion]);

  const changeQuantity = (entry: CollectionEntry, quantity: number) => {
    const apply = () => setQuantity(db, entry.id, quantity).then(reload);
    if (quantity === 0) {
      Alert.alert('Quitar de la colección', `¿Quitar ${entry.card.name} (${entry.condition}${entry.isFoil ? ', foil' : ''})?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Quitar', style: 'destructive', onPress: () => void apply() },
      ]);
    } else {
      void apply();
    }
  };

  if (card === undefined) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (card === null) {
    return (
      <View style={styles.centered}>
        <Stack.Screen options={{ title: 'Carta' }} />
        <Text style={styles.muted}>No encuentro la carta «{id}» en el catálogo.</Text>
      </View>
    );
  }

  const ownedTotal = owned.reduce((n, e) => n + e.quantity, 0);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: card.name }} />
      <CardDetails card={card} owned={ownedTotal} imageWidth={150} />
      <PriceHistoryChart points={history} />

      {owned.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>En tu colección</Text>
          {owned.map((e) => (
            <View key={e.id} style={styles.ownedRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.ownedName}>
                  {labels.condition[e.condition]}
                  {e.isFoil ? ' · Foil ✦' : ''}
                </Text>
                <Text style={styles.muted}>
                  {e.language} · {e.unitPriceCents != null ? `${formatCents(e.unitPriceCents)} c/u` : 'sin precio'}
                </Text>
              </View>
              <Stepper value={e.quantity} min={0} onChange={(q) => changeQuantity(e, q)} />
            </View>
          ))}
        </View>
      )}

      <View style={styles.section}>
        <AddToCollectionForm key={card.id} card={card} onAdded={reload} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background },
  muted: { ...typography.caption, color: colors.textMuted },
  section: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  sectionTitle: { ...typography.headline, color: colors.text },
  ownedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  ownedName: { ...typography.body, color: colors.text },
});
