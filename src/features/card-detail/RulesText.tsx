import { useMemo } from 'react';
import { StyleSheet, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, domainColors } from '@/theme';
import { parseRulesText, type RulesSegment } from '@/utils/rulesText';

interface Props {
  text: string;
  style?: TextStyle;
}

/** Rules text with Riftbound icons (energy, runes, might, exhaust) and keywords. */
export function RulesText({ text, style }: Props) {
  const segments = useMemo(() => parseRulesText(text), [text]);
  return <Text style={style}>{segments.map(renderSegment)}</Text>;
}

function renderSegment(seg: RulesSegment, i: number) {
  switch (seg.kind) {
    case 'text':
      return seg.text;
    case 'keyword':
      return (
        <Text key={i} style={styles.keyword}>
          {seg.text}
        </Text>
      );
    case 'energy':
      return (
        <Text key={i} style={styles.energy} accessibilityLabel={t.card.rules.energy(seg.value)}>
          {` ${seg.value} `}
        </Text>
      );
    case 'rune':
      return (
        <Text
          key={i}
          style={[styles.rune, { color: seg.domain ? domainColors[seg.domain] : colors.primary }]}
          accessibilityLabel={seg.domain ? t.card.rules.rune(t.labels.domain[seg.domain]) : t.card.rules.anyRune}>
          {seg.domain ? '◆' : '✦'}
        </Text>
      );
    case 'might':
      return (
        <Text key={i} style={styles.icon} accessibilityLabel={t.card.rules.might}>
          ⚔
        </Text>
      );
    case 'exhaust':
      return (
        <Text key={i} style={styles.icon} accessibilityLabel={t.card.rules.exhaust}>
          ⟳
        </Text>
      );
  }
}

const styles = StyleSheet.create({
  keyword: { fontWeight: '700', color: colors.primary },
  energy: {
    fontWeight: '700',
    color: colors.background,
    backgroundColor: colors.text,
  },
  rune: { fontWeight: '700' },
  icon: { fontWeight: '700', color: colors.text },
});
