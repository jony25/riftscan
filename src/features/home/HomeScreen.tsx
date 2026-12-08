import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CardListRow } from '@/components/CardListRow';
import { LegalNotice } from '@/components/LegalNotice';
import { Icon } from '@/components/ui/Icon';
import { SearchField } from '@/components/ui/SearchField';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { QuickAddSheet } from '@/features/card-detail/QuickAddSheet';
import { usePriceRefresh } from '@/features/prices/usePriceRefresh';
import { colors, radius, spacing, typography } from '@/theme';
import type { Card } from '@/types/domain';
import { formatShortDate } from '@/utils/date';

import { CardCarousel, type CarouselItem } from './components/CardCarousel';
import { PortfolioCard } from './components/PortfolioCard';
import { useCardSearch } from './hooks/useCardSearch';
import { useHomeData, type HomeData } from './hooks/useHomeData';

type TrendDirection = 'rising' | 'falling';

const TREND_OPTIONS = [
  { value: 'rising', label: 'Suben' },
  { value: 'falling', label: 'Bajan' },
] as const;

const openCard = (card: Card) => router.push({ pathname: '/card/[id]', params: { id: card.id } });

/** Inicio: valor de la colección, tendencias de precio, las más valiosas y buscador con alta rápida. */
export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const prices = usePriceRefresh();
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
    <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.brandRow}>
        <View>
          <Text style={styles.overline}>RiftScan</Text>
          <Text style={styles.title} accessibilityRole="header">
            Inicio
          </Text>
        </View>
        <PriceStatus date={data?.latestPriceDate ?? null} status={prices.status} />
      </View>
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar carta por nombre o código"
        accessibilityLabel="Buscar cartas"
      />
    </View>
  );

  if (search.active) {
    return (
      <View style={styles.container}>
        <FlatList
          data={search.results}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => (
            <View style={styles.rowWrap}>
              <CardListRow card={item} onPress={openCard} onAdd={setQuickAdd} />
            </View>
          )}
          ListHeaderComponent={
            <>
              {header}
              <Text style={styles.resultsCount}>
                {search.searching && search.results.length === 0
                  ? 'Buscando…'
                  : `${search.results.length}${search.results.length === 40 ? '+' : ''} ${
                      search.results.length === 1 ? 'resultado' : 'resultados'
                    }`}
              </Text>
            </>
          }
          ListEmptyComponent={
            search.searching ? (
              <ActivityIndicator color={colors.primary} style={styles.loader} />
            ) : (
              <View style={styles.emptySearch}>
                <Icon name="search" size={36} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Sin resultados</Text>
                <Text style={styles.emptyText}>Prueba con otra parte del nombre o un código como «OGN-001».</Text>
              </View>
            )
          }
          ItemSeparatorComponent={RowSeparator}
          contentContainerStyle={styles.resultsContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
        <QuickAddSheet card={quickAdd} onClose={closeQuickAdd} onAdded={onAdded} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={prices.status === 'refreshing'}
            onRefresh={() => void prices.refresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surfaceAlt}
            progressViewOffset={insets.top}
          />
        }
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={Keyboard.dismiss}>
        {header}
        <PortfolioCard summary={data?.summary ?? null} onOpenCollection={goCollection} onScan={goScan} />
        <Dashboard
          data={data}
          trendDirection={trendDirection}
          onTrendDirection={setTrendDirection}
          onPressCard={setQuickAdd}
        />
        <LegalNotice />
      </ScrollView>
      <QuickAddSheet card={quickAdd} onClose={closeQuickAdd} onAdded={onAdded} />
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

  return (
    <View style={styles.sections}>
      {(loading || hasTrends) && (
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.flex}>
              <SectionHeader
                title="Tendencias"
                icon={trendDirection === 'rising' ? 'up' : 'down'}
                iconColor={trendDirection === 'rising' ? colors.success : colors.danger}
                subtitle={
                  trends?.fromDate ? `Desde el ${formatShortDate(trends.fromDate, false)} · TCGplayer` : null
                }
              />
            </View>
            <SegmentedControl options={TREND_OPTIONS} value={trendDirection} onChange={onTrendDirection} />
          </View>
          {trendItems.length > 0 || loading ? (
            <CardCarousel items={trendItems} onPress={onPressCard} loading={loading} />
          ) : (
            <Text style={styles.sectionEmpty}>
              {trendDirection === 'rising' ? 'Ninguna carta ha subido en este periodo.' : 'Ninguna carta ha bajado en este periodo.'}
            </Text>
          )}
        </View>
      )}

      {!loading && !hasTrends && (
        <View style={styles.notice}>
          <Icon name="history" size={22} color={colors.primary} />
          <View style={styles.flex}>
            <Text style={styles.noticeTitle}>Tendencias en camino</Text>
            <Text style={styles.noticeText}>
              Aparecerán en cuanto haya precios de dos días distintos. La app los descarga sola cada día; también
              puedes tirar hacia abajo para actualizar.
            </Text>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeaderPad}>
          <SectionHeader title="Las más valiosas" icon="value" subtitle="Precio de mercado más alto" />
        </View>
        <CardCarousel items={valuable} onPress={onPressCard} loading={loading} />
      </View>
    </View>
  );
}

function PriceStatus({ date, status }: { date: string | null; status: 'idle' | 'refreshing' | 'error' }) {
  const text =
    status === 'refreshing'
      ? 'Actualizando…'
      : date
        ? `Precios ${formatShortDate(date, false)}`
        : 'Sin precios';
  return (
    <View style={styles.status} accessibilityLabel={`Estado de precios: ${text}`}>
      {status === 'refreshing' ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <View style={[styles.statusDot, { backgroundColor: status === 'error' ? colors.warning : colors.success }]} />
      )}
      <Text style={styles.statusText}>{text}</Text>
    </View>
  );
}

function RowSeparator() {
  return <View style={styles.rowSeparator} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  overline: { ...typography.overline, color: colors.primary },
  title: { ...typography.display, color: colors.text },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: 4,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { ...typography.caption, color: colors.textSecondary },
  sections: { gap: spacing.xl, paddingTop: spacing.xl },
  section: { gap: spacing.md },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  sectionHeaderPad: { paddingHorizontal: spacing.lg },
  sectionEmpty: { ...typography.callout, color: colors.textMuted, paddingHorizontal: spacing.lg },
  notice: {
    flexDirection: 'row',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primary,
  },
  noticeTitle: { ...typography.subtitle, color: colors.text, marginBottom: 2 },
  noticeText: { ...typography.callout, color: colors.textSecondary, lineHeight: 20 },
  resultsContent: { paddingBottom: spacing.xxl },
  resultsCount: { ...typography.overline, color: colors.textMuted, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  rowWrap: { paddingHorizontal: spacing.lg },
  rowSeparator: { height: spacing.sm },
  loader: { marginTop: spacing.xl },
  emptySearch: { alignItems: 'center', gap: spacing.sm, padding: spacing.xxl },
  emptyTitle: { ...typography.headline, color: colors.text },
  emptyText: { ...typography.callout, color: colors.textMuted, textAlign: 'center' },
});
