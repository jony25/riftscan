import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import type { ScanStatus } from '../hooks/useCardScanner';
import type { Region } from '../phash/phash';

const STATUS_COLOR: Record<ScanStatus, string> = {
  loading: colors.textMuted,
  searching: colors.text,
  detecting: colors.warning,
  locked: colors.success,
};

interface Props {
  status: ScanStatus;
  /** 0..1, stabilizer progress. */
  progress: number;
  /** Guide frame in camera view coordinates (see `guideFrame`). */
  frame: Region;
}

/** Dark mask with a card-shaped hole, guide corners and status text. */
export function ScanOverlay({ status, progress, frame }: Props) {
  const { x: left, y: top, width: frameW, height: frameH } = frame;
  const color = STATUS_COLOR[status];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Mask: four rectangles around the hole */}
      <View style={[styles.mask, { top: 0, left: 0, right: 0, height: top }]} />
      <View style={[styles.mask, { top: top + frameH, left: 0, right: 0, bottom: 0 }]} />
      <View style={[styles.mask, { top, left: 0, width: left, height: frameH }]} />
      <View style={[styles.mask, { top, right: 0, width: left, height: frameH }]} />

      <View style={[styles.frame, { top, left, width: frameW, height: frameH }]}>
        <Corner color={color} style={{ top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4 }} />
        <Corner color={color} style={{ top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4 }} />
        <Corner color={color} style={{ bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4 }} />
        <Corner color={color} style={{ bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4 }} />
      </View>

      <View style={[styles.pill, { top: top + frameH + spacing.lg }]}>
        <Text style={[styles.pillText, { color }]}>{t.scanner.status[status]}</Text>
        {status === 'detecting' && (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: color }]} />
          </View>
        )}
      </View>
    </View>
  );
}

function Corner({ color, style }: { color: string; style: object }) {
  return <View style={[styles.corner, { borderColor: color }, style]} />;
}

const CORNER = 32;

const styles = StyleSheet.create({
  mask: { position: 'absolute', backgroundColor: colors.overlay },
  frame: { position: 'absolute' },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderRadius: radius.sm },
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(11, 14, 20, 0.85)',
  },
  pillText: { ...typography.body, fontWeight: '600' },
  progressTrack: {
    marginTop: spacing.xs,
    width: 140,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: { height: '100%' },
});
