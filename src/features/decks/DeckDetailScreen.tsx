import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, SectionList, Share, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { deleteDeck } from '@/db/repositories/decks.repo';
import { QuickAddSheet } from '@/features/card-detail/QuickAddSheet';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import { DECK_SECTIONS, type Card, type DeckEntry, type DeckSection } from '@/types/domain';
import { formatCents } from '@/utils/currency';

import { DeckCardRow } from './components/DeckCardRow';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { missingCardsList, type DeckLineProgress } from './deckProgress';
import { useDeck } from './hooks/useDeck';

type Filter = 'all' | 'missing' | 'owned';

const FILTERS = [
  { value: 'missing', label: t.decks.filterMissing },
  { value: 'owned', label: t.decks.filterOwned },
  { value: 'all', label: t.decks.filterAll },
] as const;

type Row = { kind: 'card'; line: DeckLineProgress } | { kind: 'unresolved'; entry: DeckEntry };
interface Section {
  key: string;
  title: string;
  count: number;
  hint?: string;
  data: Row[];
}

/** A deck: progress, cost to complete, and every card marked as owned or missing. */
export function DeckDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const deckId = Number(id);
  const db = useSQLiteContext();
  const { state, reload } = useDeck(deckId);
  const [filter, setFilter] = useState<Filter>('missing');
  const [quickAdd, setQuickAdd] = useState<Card | null>(null);
  const closeQuickAdd = useCallback(() => setQuickAdd(null), []);

  const sections = useMemo<Section[]>(() => {
    if (state.status !== 'ready') return [];
    const { progress } = state;
    const visible = progress.lines.filter((l) =>
      filter === 'all' ? true : filter === 'missing' ? l.missing > 0 : l.owned > 0,
    );
    const bySection = new Map<DeckSection, DeckLineProgress[]>();
    for (const line of visible) {
      const list = bySection.get(line.entry.section) ?? [];
      list.push(line);
      bySection.set(line.entry.section, list);
    }
    const out: Section[] = DECK_SECTIONS.flatMap((s) => {
      const lines = bySection.get(s);
      if (!lines) return [];
      return [
        {
          key: s,
          title: t.decks.sections[s],
          count: lines.reduce((sum, l) => sum + l.entry.quantity, 0),
          data: lines.map((line): Row => ({ kind: 'card', line })),
        },
      ];
    });
    if (filter !== 'owned' && progress.unresolved.length > 0) {
      out.push({
        key: 'unresolved',
        title: t.decks.notRecognized,
        count: progress.unresolved.reduce((sum, e) => sum + e.quantity, 0),
        hint: t.decks.notRecognizedHint,
        data: progress.unresolved.map((entry): Row => ({ kind: 'unresolved', entry })),
      });
    }
    return out;
  }, [state, filter]);

  if (state.status === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (state.status === 'missing') {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{t.decks.notFound}</Text>
      </View>
    );
  }

  const { deck, progress } = state;
  const complete = progress.missingCards === 0 && progress.totalCards > 0;

  const share = () => {
    Share.share({ title: t.decks.shareTitle(deck.name), message: missingCardsList(progress) }).catch(() => undefined);
  };
  const confirmDelete = () => {
    Alert.alert(t.decks.deleteTitle, t.decks.deleteConfirm(deck.name), [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.decks.delete,
        style: 'destructive',
        onPress: () => {
          deleteDeck(db, deck.id).then(
            () => router.back(),
            (e: unknown) => console.warn('[deck] delete failed', e),
          );
        },
      },
    ]);
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        {deck.name}
      </Text>
      <View style={styles.summary}>
        <View style={styles.statsRow}>
          <Stat label={t.decks.owned} value={`${progress.ownedCards}/${progress.totalCards}`} color={colors.success} />
          <Stat label={t.decks.missing} value={String(progress.missingCards)} color={colors.danger} />
          <Stat
            label={t.decks.toComplete}
            value={formatCents(progress.missingValueCents)}
            color={colors.primary}
            note={progress.missingWithoutPrice > 0 ? t.decks.withoutPrice(progress.missingWithoutPrice) : undefined}
          />
        </View>
        <ProgressBar value={progress.ownedCards} total={progress.totalCards} height={8} />
        {complete && (
          <View style={styles.completeRow}>
            <Icon name="check" size={16} color={colors.success} />
            <Text style={styles.completeText}>{t.decks.complete}</Text>
          </View>
        )}
      </View>
      <View style={styles.actions}>
        <Action
          icon="edit"
          label={t.decks.edit}
          onPress={() => router.push({ pathname: '/deck-editor', params: { id: String(deck.id) } })}
        />
        {!complete && <Action icon="share" label={t.decks.share} onPress={share} />}
        <Action icon="trash" label={t.decks.delete} onPress={confirmDelete} danger />
      </View>
      <View style={styles.filters}>
        <SegmentedControl options={FILTERS} value={filter} onChange={setFilter} />
      </View>
    </View>
  );

  return (
    <>
      <SectionList
        style={styles.container}
        contentContainerStyle={styles.content}
        sections={sections}
        keyExtractor={(row) => String(row.kind === 'card' ? row.line.entry.id : row.entry.id)}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={[styles.muted, styles.emptyText]}>{t.decks.nothingHere}</Text>}
        ItemSeparatorComponent={() => <View style={{ height: spacing.xs }} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {section.title} <Text style={styles.sectionCount}>· {section.count}</Text>
            </Text>
            {section.hint ? <Text style={styles.sectionHint}>{section.hint}</Text> : null}
          </View>
        )}
        renderItem={({ item }) =>
          item.kind === 'card' ? (
            <DeckCardRow line={item.line} onPress={setQuickAdd} />
          ) : (
            <View style={styles.unresolvedRow}>
              <Icon name="warning" size={16} color={colors.warning} />
              <Text style={styles.unresolvedText} numberOfLines={2}>
                {item.entry.quantity} {item.entry.rawName}
              </Text>
            </View>
          )
        }
      />
      <QuickAddSheet card={quickAdd} onClose={closeQuickAdd} onAdded={reload} />
    </>
  );
}

function Stat({ label, value, color, note }: { label: string; value: string; color: string; note?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {note ? <Text style={styles.statNote}>{note}</Text> : null}
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  danger = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}>
      <Icon name={icon} size={18} color={color} />
      <Text style={[styles.actionLabel, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  muted: { ...typography.callout, color: colors.textMuted, textAlign: 'center' },
  emptyText: { paddingVertical: spacing.xl },
  header: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  title: { ...typography.title, color: colors.text },
  summary: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: 2 },
  statLabel: { ...typography.overline, color: colors.textMuted },
  statValue: { ...typography.title, ...typography.numeric },
  statNote: { ...typography.caption, color: colors.textMuted },
  completeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  completeText: { ...typography.callout, color: colors.success },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.75 },
  actionLabel: { ...typography.caption, fontWeight: '700', flexShrink: 1 },
  filters: { alignItems: 'flex-start' },
  sectionHeader: { paddingTop: spacing.lg, paddingBottom: spacing.sm, gap: 2 },
  sectionTitle: { ...typography.overline, color: colors.textSecondary },
  sectionCount: { color: colors.textMuted },
  sectionHint: { ...typography.caption, color: colors.textMuted },
  unresolvedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  unresolvedText: { ...typography.callout, color: colors.textSecondary, flex: 1 },
});
