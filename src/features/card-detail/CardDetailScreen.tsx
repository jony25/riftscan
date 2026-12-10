import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { getCardById } from '@/db/repositories/cards.repo';
import { listCollection, setQuantity } from '@/db/repositories/collection.repo';
import { getPriceHistory, type PricePoint } from '@/db/repositories/prices.repo';
import { usePriceRefresh } from '@/features/prices/usePriceRefresh';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import type { Card, CollectionEntry } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import { AddToCollectionForm } from './AddToCollectionForm';
import { CardDetails } from './CardDetails';
import { PriceHistoryChart } from './PriceHistoryChart';

/** Full card page (from the collection or the scanner): data, the copies you own, and adding more. */
export function CardDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [card, setCard] = useState<Card | null | undefined>(undefined);
  const [owned, setOwned] = useState<CollectionEntry[]>([]);
  const [history, setHistory] = useState<PricePoint[]>([]);
  const { version: priceVersion } = usePriceRefresh({ auto: false });
  const { width } = useWindowDimensions();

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
      Alert.alert(t.card.removeTitle, t.card.removeConfirm(entry.card.name, entry.condition, entry.isFoil), [
        { text: t.common.cancel, style: 'cancel' },
        { text: t.common.remove, style: 'destructive', onPress: () => void apply() },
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
        <Stack.Screen options={{ title: t.card.title }} />
        <Text style={styles.muted}>{t.card.notFound(id)}</Text>
      </View>
    );
  }

  const ownedTotal = owned.reduce((n, e) => n + e.quantity, 0);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {/* The name is the page's own heading, so the bar only keeps the back button. */}
      <Stack.Screen options={{ title: '' }} />
      <CardDetails card={card} owned={ownedTotal} layout="hero" imageWidth={Math.min(240, Math.round(width * 0.58))} />
      <PriceHistoryChart points={history} />

      {owned.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t.card.inYourCollection}</Text>
          {owned.map((e) => (
            <View key={e.id} style={styles.ownedRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.ownedName}>
                  {t.labels.condition[e.condition]}
                  {e.isFoil ? t.card.foilSuffix : ''}
                </Text>
                <Text style={styles.muted}>
                  {e.language} ·{' '}
                  {e.unitPriceCents != null ? t.card.each(formatCents(e.unitPriceCents)) : t.card.noPrice}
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
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  muted: { ...typography.caption, color: colors.textMuted },
  section: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  sectionTitle: { ...typography.headline, color: colors.text },
  ownedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  ownedName: { ...typography.body, color: colors.text },
});
