import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardListRow } from '@/components/CardListRow';
import { LegalNotice } from '@/components/LegalNotice';
import { Button } from '@/components/ui/Button';
import type { ViewMode } from '@/components/ui/FilterControls';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import type { CatalogFilters as Filters, CatalogSort } from '@/db/repositories/catalog.repo';
import { QuickAddSheet } from '@/features/card-detail/QuickAddSheet';
import { t } from '@/i18n';
import { CARD_ASPECT_RATIO, colors, radius, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatCount } from '@/utils/currency';
import { selectionHaptic } from '@/utils/haptics';

import { activeFilterCount, CatalogFilters } from './components/CatalogFilters';
import { CatalogTile } from './components/CatalogTile';
import { CompletionCard } from './components/CompletionCard';
import { useCatalog } from './hooks/useCatalog';

const COLUMNS = 3;
const SORTS: readonly CatalogSort[] = ['number', 'name', 'price_desc', 'price_asc'];
const isSort = (value: string | undefined): value is CatalogSort => SORTS.some((s) => s === value);
/** Scrolled this far, the "back to top" button shows up. */
const TOP_BUTTON_AFTER = 1200;

/** Every card in the catalog: search, filters, sort by price/name/number, owned badges. */
export function CatalogScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tileWidth = (width - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS;

  const [filters, setFilters] = useState<Filters>({ sort: 'number' });

  // Other screens can open the catalog with a sort (`/cards?sort=price_desc&at=…`);
  // `at` makes the same link work again after the user changed the sort here.
  const params = useLocalSearchParams<{ sort?: string; at?: string }>();
  const request = isSort(params.sort) ? `${params.sort}@${params.at ?? ''}` : null;
  const [appliedRequest, setAppliedRequest] = useState<string | null>(null);
  if (request && request !== appliedRequest && isSort(params.sort)) {
    setAppliedRequest(request);
    setFilters({ sort: params.sort });
  }
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [quickAdd, setQuickAdd] = useState<Card | null>(null);
  const { cards, counts, owned, sets, loading, hasMore, loadingMore, loadMore, refreshOwned } = useCatalog(filters);

  const listRef = useRef<FlatList<Card>>(null);
  // Tapping the tab again scrolls back to the top.
  useScrollToTop(listRef);

  // A new sort or filter starts the list again from the top.
  const shapeKey = JSON.stringify({ ...filters, query: undefined });
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [shapeKey]);

  const [showTop, setShowTop] = useState(false);
  const [topOpacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(topOpacity, { toValue: showTop ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [showTop, topOpacity]);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > TOP_BUTTON_AFTER;
    setShowTop((prev) => (prev === next ? prev : next));
  }, []);

  const openCard = useCallback((card: Card) => router.push({ pathname: '/card/[id]', params: { id: card.id } }), []);
  const openQuickAdd = useCallback((card: Card) => setQuickAdd(card), []);

  const extraFilters = !!(filters.query?.trim() || filters.rarity || filters.domain || filters.type);
  const setName = sets.find((s) => s.code === filters.setCode)?.name;
  const completionLabel = extraFilters ? t.catalog.filteredCards : (setName ?? t.catalog.wholeCatalog);
  const filtered = extraFilters || activeFilterCount(filters) > 0;

  const header = (
    <View style={{ paddingTop: insets.top + spacing.md }}>
      <View style={styles.titleBlock}>
        <Text style={styles.overline}>RiftScan</Text>
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">
            {t.catalog.title}
          </Text>
          {!loading && (
            <Text style={styles.titleCount}>
              {formatCount(counts.total)} {t.common.cards(counts.total)}
            </Text>
          )}
        </View>
      </View>
      <CompletionCard label={completionLabel} counts={counts} loading={loading} />
      <CatalogFilters
        filters={filters}
        onChange={setFilters}
        sets={sets}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />
    </View>
  );

  const empty = loading ? (
    <View style={styles.skeletonGrid}>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={{ width: tileWidth, gap: spacing.sm }}>
          <Skeleton width={tileWidth} height={tileWidth / CARD_ASPECT_RATIO} />
          <Skeleton width={tileWidth * 0.8} height={12} borderRadius={radius.sm} />
        </View>
      ))}
    </View>
  ) : (
    <View style={styles.empty}>
      <Icon name="search" size={36} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>{t.catalog.noMatchesTitle}</Text>
      <Text style={styles.muted}>{t.catalog.noMatchesText}</Text>
      {filtered && (
        <Button label={t.filters.clear} variant="secondary" onPress={() => setFilters({ sort: filters.sort })} />
      )}
    </View>
  );

  const footer = loadingMore ? (
    <ActivityIndicator color={colors.primary} style={styles.footerSpinner} />
  ) : !hasMore && cards.length > 0 ? (
    <LegalNotice />
  ) : undefined;

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        key={viewMode} // numColumns can't change on the fly
        data={cards}
        numColumns={viewMode === 'grid' ? COLUMNS : 1}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={loadMore}
        onEndReachedThreshold={0.8}
        onScroll={onScroll}
        scrollEventThrottle={100}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        removeClippedSubviews
        renderItem={({ item }) =>
          viewMode === 'grid' ? (
            <CatalogTile
              card={item}
              width={tileWidth}
              owned={owned[item.id] ?? 0}
              onPress={openCard}
              onLongPress={openQuickAdd}
            />
          ) : (
            <View style={styles.listItem}>
              <CardListRow card={item} owned={owned[item.id] ?? 0} onPress={openCard} onAdd={openQuickAdd} />
            </View>
          )
        }
      />

      <Animated.View
        pointerEvents={showTop ? 'auto' : 'none'}
        style={[styles.topButtonWrap, { opacity: topOpacity }]}>
        <Pressable
          onPress={() => {
            selectionHaptic();
            listRef.current?.scrollToOffset({ offset: 0, animated: true });
          }}
          style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t.catalog.backToTop}>
          <Icon name="arrowUp" size={20} color={colors.onPrimary} />
        </Pressable>
      </Animated.View>

      <QuickAddSheet card={quickAdd} onClose={() => setQuickAdd(null)} onAdded={refreshOwned} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: spacing.xxl },
  titleBlock: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  overline: { ...typography.overline, color: colors.primary },
  title: { ...typography.display, color: colors.text },
  titleCount: { ...typography.callout, color: colors.textMuted, ...typography.numeric },
  gridRow: { gap: spacing.md, paddingHorizontal: spacing.lg, marginBottom: spacing.lg },
  listItem: { paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    rowGap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  empty: { alignItems: 'center', gap: spacing.md, padding: spacing.xl, paddingTop: spacing.xxl },
  emptyTitle: { ...typography.headline, color: colors.text },
  muted: { ...typography.callout, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
  footerSpinner: { marginVertical: spacing.xl },
  topButtonWrap: { position: 'absolute', right: spacing.lg, bottom: spacing.lg },
  topButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  pressed: { opacity: 0.8 },
});
