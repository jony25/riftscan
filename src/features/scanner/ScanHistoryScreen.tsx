import { router, Stack, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { CardImage } from '@/components/CardImage';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { clearScanHistory, listScanHistory, type ScanHistoryItem } from '@/db/repositories/scans.repo';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import { formatDateTime } from '@/utils/date';

/** Everything the scanner recognized (or you picked by hand), newest first. */
export function ScanHistoryScreen() {
  const db = useSQLiteContext();
  const [items, setItems] = useState<ScanHistoryItem[] | null>(null);
  const [tick, setTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setTick((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    let cancelled = false;
    listScanHistory(db).then(
      (list) => !cancelled && setItems(list),
      (e: unknown) => console.warn('[history] load failed', e),
    );
    return () => {
      cancelled = true;
    };
  }, [db, tick]);

  const confirmClear = () => {
    Alert.alert(t.history.clearTitle, t.history.clearConfirm, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.history.clear,
        style: 'destructive',
        onPress: () => {
          clearScanHistory(db).then(
            () => setTick((n) => n + 1),
            (e: unknown) => console.warn('[history] clear failed', e),
          );
        },
      },
    ]);
  };

  if (!items) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            items.length > 0 ? (
              <Pressable
                onPress={confirmClear}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={t.history.clearTitle}>
                <Text style={styles.clear}>{t.history.clear}</Text>
              </Pressable>
            ) : null,
        }}
      />
      <FlatList
        style={styles.container}
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="history" size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>{t.history.empty}</Text>
            <Text style={styles.muted}>{t.history.emptyText}</Text>
          </View>
        }
        renderItem={({ item }) => <HistoryRow item={item} />}
      />
    </>
  );
}

function HistoryRow({ item }: { item: ScanHistoryItem }) {
  const { card } = item;
  const detail = `${t.sheet.recognizedBy(t.sheet.methods[item.method], Math.round(item.confidence * 100))} · ${formatDateTime(item.scannedAt)}`;
  return (
    <Pressable
      disabled={!card}
      onPress={() => card && router.push({ pathname: '/card/[id]', params: { id: card.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${card?.name ?? t.history.unknownCard}, ${detail}`}>
      {card ? (
        <CardImage card={card} width={44} />
      ) : (
        <View style={styles.placeholder}>
          <Icon name="warning" size={18} color={colors.textMuted} />
        </View>
      )}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {card?.name ?? item.rawText ?? t.history.unknownCard}
        </Text>
        {card && (
          <Text style={styles.meta} numberOfLines={1}>
            {card.setCode} #{card.collectorNumber}
          </Text>
        )}
        <Text style={styles.meta} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      {card && <Icon name="chevron" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  clear: { ...typography.subtitle, color: colors.danger },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
  emptyTitle: { ...typography.headline, color: colors.text },
  muted: { ...typography.callout, color: colors.textMuted, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.75 },
  placeholder: {
    width: 44,
    height: 61,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  info: { flex: 1, gap: 2 },
  name: { ...typography.subtitle, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
});
