import { useMemo } from 'react';
import { StyleSheet, Text, type TextStyle } from 'react-native';

import { colors, domainColors } from '@/theme';
import { parseRulesText, type RulesSegment } from '@/utils/rulesText';

interface Props {
  text: string;
  style?: TextStyle;
}

/** Texto de reglas con los iconos de Riftbound (energía, runas, fuerza, agotar) y palabras clave. */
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
        <Text key={i} style={styles.energy} accessibilityLabel={`${seg.value} de energía`}>
          {` ${seg.value} `}
        </Text>
      );
    case 'rune':
      return (
        <Text
          key={i}
          style={[styles.rune, { color: seg.domain ? domainColors[seg.domain] : colors.primary }]}
          accessibilityLabel={seg.domain ? `runa ${seg.domain}` : 'runa de cualquier dominio'}>
          {seg.domain ? '◆' : '✦'}
        </Text>
      );
    case 'might':
      return (
        <Text key={i} style={styles.icon} accessibilityLabel="fuerza">
          ⚔
        </Text>
      );
    case 'exhaust':
      return (
        <Text key={i} style={styles.icon} accessibilityLabel="agotar">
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
