import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardListRow } from '@/components/CardListRow';
import { LegalNotice } from '@/components/LegalNotice';
import { Icon } from '@/components/ui/Icon';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SearchField } from '@/components/ui/SearchField';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StatusBarScrim } from '@/components/ui/StatusBarScrim';
import { Text } from '@/components/ui/Text';
import { QuickAddSheet } from '@/features/card-detail/QuickAddSheet';
import { DeckRow } from '@/features/decks/components/DeckRow';
import { usePriceRefresh } from '@/features/prices/usePriceRefresh';
import { UpdateBanner } from '@/features/updates/UpdateBanner';
import { useAppUpdate } from '@/features/updates/useAppUpdate';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { daysBetween, formatShortDate, localToday } from '@/utils/date';

import { CardCarousel, type CarouselItem } from './components/CardCarousel';
import { PortfolioCard } from './components/PortfolioCard';
import { MAX_SEARCH_RESULTS, useCardSearch } from './hooks/useCardSearch';
import { useHomeData, type HomeData } from './hooks/useHomeData';

type TrendDirection = 'rising' | 'falling';

const TREND_OPTIONS = [
  { value: 'rising', label: t.home.rising },
  { value: 'falling', label: t.home.falling },
] as const;

const BRAND_MARK = require('../../../assets/images/icon.png');

const NO_RESULTS: Card[] = [];

const openCard = (card: Card) => router.push({ pathname: '/card/[id]', params: { id: card.id } });

/**
 * Home: update notice, collection value, recently added cards, price trends, most valuable cards, decks and
 * search with quick add.
 */
export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const prices = usePriceRefresh();
  const appUpdate = useAppUpdate();
  const [addedTick, setAddedTick] = useState(0);
  const data = useHomeData(prices.version + addedTick);
  const [query, setQuery] = useState('');
  const search = useCardSearch(query, prices.version);
  const [quickAdd, setQuickAdd] = useState<Card | null>(null);
  const [trendDirection, setTrendDirection] = useState<TrendDirection>('rising');

  const closeQuickAdd = useCallback(() => setQuickAdd(null), []);
  const onAdded = useCallback(() => setAddedTick((t) => t + 1), []);
  const goScan = useCallback(() => router.navigate('/scan'), []);
  const goCollection = useCallback(() => router.navigate('/collection'), []);

  const header = (
    <View>
      <ScreenHeader
        title={t.home.brand}
        leading={<Image source={BRAND_MARK} style={styles.brandMark} accessibilityIgnoresInvertColors />}
        accessory={<PriceStatus date={data?.latestPriceDate ?? null} status={prices.status} />}
      />
      <View style={styles.searchWrap}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t.home.searchPlaceholder}
          accessibilityLabel={t.home.searchLabel}
        />
      </View>
    </View>
  );

  // One FlatList for both modes: swapping a ScrollView for a list when the first letter is typed remounted the
  // search field, and the keyboard kept typing into the old one (only the first letter got through).
  return (
    <View style={styles.container}>
      <FlatList
        data={search.active ? search.results : NO_RESULTS}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <View style={styles.rowWrap}>
            <CardListRow card={item} onPress={openCard} onAdd={setQuickAdd} />
          </View>
        )}
        ListHeaderComponent={
          <>
            {header}
            {search.active ? (
              <Text style={styles.resultsCount}>
                {search.searching && search.results.length === 0
                  ? t.home.searching
                  : t.home.results(search.results.length, search.results.length >= MAX_SEARCH_RESULTS)}
              </Text>
            ) : (
              <>
                {appUpdate.update && (
                  <UpdateBanner
                    update={appUpdate.update}
                    currentVersion={appUpdate.currentVersion}
                    progress={appUpdate.progress}
                    onInstall={appUpdate.install}
                    onOpenNotes={appUpdate.openNotes}
                    onDismiss={appUpdate.dismiss}
                  />
                )}
                <PortfolioCard summary={data?.summary ?? null} onOpenCollection={goCollection} onScan={goScan} />
                <Dashboard
                  data={data}
                  trendDirection={trendDirection}
                  onTrendDirection={setTrendDirection}
                  onPressCard={setQuickAdd}
                />
              </>
            )}
          </>
        }
        ListEmptyComponent={
          !search.active ? undefined : search.searching ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : (
            <View style={styles.emptySearch}>
              <Icon name="search" size={36} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>{t.home.noResults}</Text>
              <Text style={styles.emptyText}>{t.home.noResultsHint}</Text>
            </View>
          )
        }
        ListFooterComponent={search.active ? undefined : <LegalNotice />}
        ItemSeparatorComponent={RowSeparator}
        contentContainerStyle={search.active ? styles.resultsContent : undefined}
        refreshControl={
          <RefreshControl
            enabled={!search.active}
            refreshing={prices.status === 'refreshing'}
            onRefresh={() => void prices.refresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surfaceAlt}
            progressViewOffset={insets.top}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />
      <QuickAddSheet card={quickAdd} onClose={closeQuickAdd} onAdded={onAdded} />
      <StatusBarScrim />
    </View>
  );
}

function Dashboard({
  data,
  trendDirection,
  onTrendDirection,
  onPressCard,
}: {
  data: HomeData | null;
  trendDirection: TrendDirection;
  onTrendDirection: (d: TrendDirection) => void;
  onPressCard: (card: Card) => void;
}) {
  const loading = data == null;
  const trends = data?.trends;
  const hasTrends = !!trends && (trends.rising.length > 0 || trends.falling.length > 0);
  const trendItems: CarouselItem[] = (trends?.[trendDirection] ?? []).map((t) => ({
    card: t.card,
    change: t.change,
    priceCents: t.currentCents,
  }));
  const valuable: CarouselItem[] = (data?.mostValuable ?? []).map((card) => ({ card }));
  const recent: CarouselItem[] = (data?.recentlyAdded ?? []).map((card) => ({ card }));

  return (
    <View style={styles.sections}>
      {recent.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderPad}>
            <SectionHeader
              title={t.home.recentlyAdded}
              subtitle={t.home.recentlyAddedSubtitle}
              actionLabel={t.home.seeAll}
              onAction={() => router.navigate('/collection')}
            />
          </View>
          <CardCarousel items={recent} onPress={openCard} />
        </View>
      )}

      {(loading || hasTrends) && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.flex}>
              <SectionHeader
                title={t.home.trends}
                subtitle={trends?.fromDate ? t.home.trendsSince(formatShortDate(trends.fromDate, false)) : null}
              />
            </View>
            <SegmentedControl options={TREND_OPTIONS} value={trendDirection} onChange={onTrendDirection} />
          </View>
          {trendItems.length > 0 || loading ? (
            <CardCarousel items={trendItems} onPress={onPressCard} loading={loading} />
          ) : (
            <Text style={styles.sectionEmpty}>
              {trendDirection === 'rising' ? t.home.noneRising : t.home.noneFalling}
            </Text>
          )}
        </View>
      )}

      {!loading && !hasTrends && (
        <View style={styles.notice}>
          <View style={styles.noticeIcon}>
            <Icon name="history" size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.noticeTitle}>{t.home.trendsPendingTitle}</Text>
            <Text style={styles.noticeText}>{t.home.trendsPendingText}</Text>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeaderPad}>
          <SectionHeader
            title={t.home.mostValuable}
            subtitle={t.home.mostValuableSubtitle}
            actionLabel={t.home.seeAll}
            onAction={() => router.navigate({ pathname: '/cards', params: { sort: 'price_desc', at: Date.now() } })}
          />
        </View>
        <CardCarousel items={valuable} onPress={onPressCard} loading={loading} />
      </View>

      {!!data && data.decks.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderPad}>
            <SectionHeader
              title={t.home.yourDecks}
              subtitle={t.home.yourDecksSubtitle}
              actionLabel={t.home.seeAllDecks}
              onAction={() => router.navigate('/decks')}
            />
          </View>
          <View style={styles.decks}>
            {data.decks.map((deck) => (
              <DeckRow
                key={deck.id}
                deck={deck}
                cover={deck.coverCardId ? data.deckCovers.get(deck.coverCardId) : undefined}
                onPress={() => router.push({ pathname: '/deck/[id]', params: { id: String(deck.id) } })}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function PriceStatus({ date, status }: { date: string | null; status: 'idle' | 'refreshing' | 'error' }) {
  const text = status === 'refreshing' ? t.home.pricesUpdating : date ? priceDateLabel(date) : t.home.noPrices;
  return (
    <View style={styles.status} accessibilityLabel={t.home.priceStatusLabel(text)}>
      {status === 'refreshing' ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <View style={[styles.statusDot, { backgroundColor: status === 'error' ? colors.warning : colors.success }]} />
      )}
      <Text style={styles.statusText}>{text}</Text>
    </View>
  );
}

/** "Today's prices", "Yesterday's prices" or "Prices Dec 7": TCGCSV publishes once a day, in the evening. */
function priceDateLabel(date: string): string {
  const age = daysBetween(date, localToday());
  if (age <= 0) return t.home.pricesToday;
  if (age === 1) return t.home.pricesYesterday;
  return t.home.pricesOf(formatShortDate(date, false));
}

function RowSeparator() {
  return <View style={styles.rowSeparator} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  brandMark: { width: 36, height: 36, borderRadius: 10 },
  searchWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { ...typography.caption, color: colors.textSecondary },
  sections: { gap: spacing.xl, paddingTop: spacing.xl },
  section: { gap: spacing.md },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  sectionHeaderPad: { paddingHorizontal: spacing.lg },
  decks: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  sectionEmpty: { ...typography.callout, color: colors.textMuted, paddingHorizontal: spacing.lg },
  notice: {
    flexDirection: 'row',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryMuted,
  },
  noticeTitle: { ...typography.subtitle, color: colors.text, marginBottom: 2 },
  noticeText: { ...typography.callout, color: colors.textSecondary },
  resultsContent: { paddingBottom: spacing.xxl },
  resultsCount: {
    ...typography.overline,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  rowWrap: { paddingHorizontal: spacing.lg },
  rowSeparator: { height: spacing.sm },
  loader: { marginTop: spacing.xl },
  emptySearch: { alignItems: 'center', gap: spacing.sm, padding: spacing.xxl },
  emptyTitle: { ...typography.headline, color: colors.text },
  emptyText: { ...typography.callout, color: colors.textMuted, textAlign: 'center' },
});
