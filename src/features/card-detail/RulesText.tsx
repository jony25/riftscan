import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, domainColors } from '@/theme';
import { parseRulesText, RULES_ICON_URLS, rulesIconUrl, type RulesSegment } from '@/utils/rulesText';

type IconSegment = Exclude<RulesSegment, { kind: 'text' } | { kind: 'keyword' }>;

interface Props {
  text: string;
  style?: TextStyle;
}

/** Icons are a touch larger than the text, like on the printed card. */
const ICON_SCALE = 1.07;
/** Inline views sit on the baseline: lower them so they center on the capitals. */
const ICON_DROP = 0.18;

let iconsCached = false;

/** Caches every glyph the first time rules text is shown, so they also show up offline afterwards. */
function cacheIcons() {
  if (iconsCached) return;
  iconsCached = true;
  Image.prefetch([...RULES_ICON_URLS], 'memory-disk').then(
    (ok) => {
      if (!ok) iconsCached = false;
    },
    () => {
      iconsCached = false;
    },
  );
}

/** Rules text with Riftbound's official icons (energy, runes, might, exhaust) and keywords. */
export function RulesText({ text, style }: Props) {
  const segments = useMemo(() => parseRulesText(text), [text]);
  const iconSize = Math.round((StyleSheet.flatten(style)?.fontSize ?? 15) * ICON_SCALE);
  const label = useMemo(() => segments.map(describe).join('').replace(/\s+/g, ' ').trim(), [segments]);

  useEffect(cacheIcons, []);

  return (
    <Text style={style} accessibilityLabel={label}>
      {segments.map((seg, i) => {
        switch (seg.kind) {
          case 'text':
            return seg.text;
          case 'keyword':
            return (
              <Text key={i} style={styles.keyword}>
                {seg.arrow ? `${seg.text} ▸` : seg.text}
              </Text>
            );
          default:
            return <RulesIcon key={i} seg={seg} size={iconSize} />;
        }
      })}
    </Text>
  );
}

/** The official glyph, or a text symbol while it can't be loaded (offline and not cached yet). */
function RulesIcon({ seg, size }: { seg: IconSegment; size: number }) {
  const [failed, setFailed] = useState(false);
  const uri = rulesIconUrl(seg);
  if (!uri || failed) return <FallbackIcon seg={seg} />;
  return (
    <View style={[styles.iconBox, { transform: [{ translateY: Math.round(size * ICON_DROP) }] }]}>
      <Image
        source={{ uri }}
        style={{ width: size, height: size }}
        contentFit="contain"
        cachePolicy="memory-disk"
        transition={0}
        onError={() => setFailed(true)}
      />
    </View>
  );
}

function FallbackIcon({ seg }: { seg: IconSegment }) {
  switch (seg.kind) {
    case 'energy':
      return <Text style={styles.energy}>{` ${seg.value} `}</Text>;
    case 'rune':
      return (
        <Text style={[styles.symbol, { color: seg.domain ? domainColors[seg.domain] : colors.primary }]}>
          {seg.domain ? '◆' : '✦'}
        </Text>
      );
    case 'might':
      return <Text style={styles.symbol}>⚔</Text>;
    case 'exhaust':
      return <Text style={styles.symbol}>⟳</Text>;
  }
}

/** Screen readers skip inline images: the whole text is read with the icons in words. */
function describe(seg: RulesSegment): string {
  switch (seg.kind) {
    case 'text':
    case 'keyword':
      return seg.text;
    case 'energy':
      return ` ${t.card.rules.energy(seg.value)} `;
    case 'rune':
      return ` ${seg.domain ? t.card.rules.rune(t.labels.domain[seg.domain]) : t.card.rules.anyRune} `;
    case 'might':
      return ` ${t.card.rules.might} `;
    case 'exhaust':
      return ` ${t.card.rules.exhaust} `;
  }
}

const styles = StyleSheet.create({
  keyword: { fontWeight: '700', color: colors.primary },
  iconBox: { paddingHorizontal: 1 },
  energy: {
    fontWeight: '700',
    color: colors.background,
    backgroundColor: colors.text,
  },
  symbol: { fontWeight: '700', color: colors.text },
});
