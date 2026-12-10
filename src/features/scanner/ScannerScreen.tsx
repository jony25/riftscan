import { router, useFocusEffect } from 'expo-router';
import { Component, Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Camera,
  CommonResolutions,
  useCameraDevice,
  useCameraPermission,
  useFrameOutput,
} from 'react-native-vision-camera';
import { useTextRecognition } from 'react-native-vision-camera-mlkit';
import { createSynchronizable, scheduleOnRN } from 'react-native-worklets';

import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { CardSheet } from '@/features/card-detail/CardSheet';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';
import { impactHaptic } from '@/utils/haptics';

import { ScanOverlay } from './components/ScanOverlay';
import { guideFrame, viewRectToImage } from './geometry';
import { useCardScanner } from './hooks/useCardScanner';
import { SAMPLE_WIDTH, sampleLuma } from './phash/frameSample';
import { hashGrayArtPlacements } from './phash/phash';

/** With no stable match after this long, try the pHash fallback (artwork of the current frame). */
const PHASH_FALLBACK_MS = 1500;
/** If no frame answers a sample request in this time (camera paused), give up. */
const SAMPLE_TIMEOUT_MS = 1500;
/** How long a scanner notice stays on screen. */
const NOTICE_MS = 4000;

export function ScannerScreen() {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();

  if (!hasPermission) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>{t.scanner.cameraTitle}</Text>
        <Text style={styles.muted}>{t.scanner.cameraText}</Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => (canRequestPermission ? requestPermission() : Linking.openSettings())}>
          <Text style={styles.primaryButtonText}>
            {canRequestPermission ? t.scanner.allowCamera : t.scanner.openSettings}
          </Text>
        </Pressable>
      </View>
    );
  }
  return (
    <ScannerErrorBoundary>
      <ScannerCamera />
    </ScannerErrorBoundary>
  );
}

interface BoundaryState {
  error: Error | null;
  attempt: number;
}

/** If the camera or OCR fails to start, show the error here instead of crashing the whole app. */
class ScannerErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.warn('[scanner] crashed', error);
  }

  private retry = () => this.setState((s) => ({ error: null, attempt: s.attempt + 1 }));

  render() {
    if (this.state.error) {
      return (
        <View style={styles.centered}>
          <Text style={styles.title}>{t.scanner.startFailed}</Text>
          <Text style={styles.muted} numberOfLines={6}>
            {this.state.error.message}
          </Text>
          <Pressable style={styles.primaryButton} onPress={this.retry}>
            <Text style={styles.primaryButtonText}>{t.common.retry}</Text>
          </Pressable>
        </View>
      );
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}

function ScannerCamera() {
  const device = useCameraDevice('back');
  const insets = useSafeAreaInsets();
  const { status, progress, hit, hasArtHashes, onLiveText, onCapture, chooseCard, reset, isLocked, seesText } =
    useCardScanner();
  const [capturing, setCapturing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState({ width: 0, height: 0 });
  const guide = guideFrame(view.width, view.height);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView({ width, height });
  }, []);

  // The camera only runs with the tab visible and the app in the foreground.
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const { textRecognition } = useTextRecognition({ language: 'LATIN' });

  // A request for an artwork sample, set on the JS thread and answered by the next frame
  // on the camera thread. Reading frames instead of taking photos means no shutter sound
  // (some phones play it even when the app turns it off) and no extra camera work.
  const [artRequest] = useState(() => createSynchronizable(false, { fixedType: true }));
  const pending = useRef<{ silent: boolean; timer: ReturnType<typeof setTimeout> } | null>(null);

  const handleSample = useCallback(
    async (silent: boolean, sample: number[] | null, width: number, height: number, text: string) => {
      try {
        const artHashes = sample && hasArtHashes ? hashGrayArtPlacements(sample, width, height) : [];
        const found = !isLocked() && (await onCapture({ text, artHashes }));
        if (!found && !silent) setNotice(t.scanner.notRecognized);
      } catch (e) {
        if (!silent) setNotice(t.scanner.captureFailed);
        console.warn('[scanner] capture failed', e);
      } finally {
        if (!silent) setCapturing(false);
      }
    },
    [hasArtHashes, isLocked, onCapture],
  );

  /** Called from the camera thread with the gray sample of the guide frame (null if unavailable). */
  const onArtSample = useCallback(
    (sample: number[] | null, width: number, height: number, text: string, orientation: string) => {
      const request = pending.current;
      if (!request) return;
      clearTimeout(request.timer);
      pending.current = null;
      if (!sample) console.warn('[scanner] no artwork sample, frame orientation:', orientation);
      void handleSample(request.silent, sample, width, height, text);
    },
    [handleSample],
  );

  /**
   * Reads the next frame: its OCR text + artwork pHash (if the catalog has hashes).
   * `silent`: automatic fallback attempt; shows no spinner or notice.
   */
  const capture = useCallback(
    (silent: boolean) => {
      if (pending.current || isLocked()) return;
      if (!silent) {
        setNotice(null);
        setCapturing(true);
      }
      const timer = setTimeout(() => {
        pending.current = null;
        artRequest.setDirty(false);
        if (!silent) {
          setCapturing(false);
          setNotice(t.scanner.captureFailed);
        }
      }, SAMPLE_TIMEOUT_MS);
      pending.current = { silent, timer };
      artRequest.setDirty(true);
    },
    [artRequest, isLocked],
  );

  // Worklet on the camera thread: OCR the frame and send the text to the JS thread.
  // dropFramesWhileBusy (default) drops frames while ML Kit is busy;
  // the final rate is limited by useCardScanner (MIN_INTERVAL_MS).
  // Physical rotation delivers upright frames, so the guide frame maps straight onto them.
  const frameOutput = useFrameOutput({
    targetResolution: CommonResolutions.HD_16_9,
    pixelFormat: 'yuv',
    enablePhysicalBufferRotation: true,
    onFrame(frame) {
      'worklet';
      try {
        const result = textRecognition(frame, { outputOrientation: 'portrait' });
        if (result.text.length > 0) scheduleOnRN(onLiveText, result.text);
        if (artRequest.getDirty()) {
          artRequest.setDirty(false);
          let sample: number[] | null = null;
          let sampleHeight = 0;
          if (frame.orientation === 'up' && frame.isPlanar && view.width > 0) {
            const luma = frame.getPlanes()[0];
            const rect = viewRectToImage(guide, view, { width: frame.width, height: frame.height });
            sampleHeight = Math.max(1, Math.round((SAMPLE_WIDTH * rect.height) / rect.width));
            sample = sampleLuma(
              new Uint8Array(luma.getPixelBuffer()),
              luma.bytesPerRow,
              rect,
              SAMPLE_WIDTH,
              sampleHeight,
            );
          }
          scheduleOnRN(onArtSample, sample, SAMPLE_WIDTH, sampleHeight, result.text, frame.orientation);
        }
      } finally {
        frame.dispose();
      }
    },
  });

  // pHash fallback (foils/glare): if OCR doesn't stabilize in ~1.5 s, read the artwork automatically.
  // Only while the live OCR sees some text: nothing to read on an empty table.
  const cameraActive = focused && appActive;
  useEffect(() => {
    if (!cameraActive || !hasArtHashes || hit || status === 'loading') return;
    const timer = setInterval(() => {
      if (seesText()) capture(true);
    }, PHASH_FALLBACK_MS);
    return () => clearInterval(timer);
  }, [cameraActive, hasArtHashes, hit, status, capture, seesText]);

  // Drop a pending request when the screen goes away.
  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current.timer);
      pending.current = null;
    },
    [],
  );

  // A notice is a hint, not a state: it goes away by itself.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const dismiss = useCallback(() => {
    setNotice(null);
    reset();
  }, [reset]);

  if (!device) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{t.scanner.noBackCamera}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container} onLayout={onLayout}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        // With the card sheet open there's no need for camera or OCR: saves battery and CPU.
        isActive={cameraActive && !hit}
        outputs={[frameOutput]}
        constraints={[{ resolutionBias: frameOutput }]}
        enableNativeTapToFocusGesture
        resizeMode="cover"
      />
      {view.width > 0 && <ScanOverlay status={status} progress={progress} frame={guide} />}

      {notice && !hit && (
        <View style={[styles.notice, { top: insets.top + spacing.lg }]}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      )}

      {!hit && (
        <Pressable
          accessibilityLabel={t.scanner.capture}
          disabled={capturing || status === 'loading'}
          onPress={() => {
            impactHaptic();
            capture(false);
          }}
          style={({ pressed }) => [
            styles.shutter,
            { bottom: spacing.xl },
            pressed && { transform: [{ scale: 0.94 }] },
          ]}>
          {capturing ? <ActivityIndicator color={colors.background} /> : <View style={styles.shutterInner} />}
        </Pressable>
      )}
      {!hit && (
        <>
          <SideButton
            icon="history"
            label={t.scanner.history}
            side="left"
            onPress={() => router.push('/scan-history')}
          />
          <SideButton icon="search" label={t.scanner.search} side="right" onPress={() => router.push('/scan-search')} />
        </>
      )}

      <CardSheet hit={hit} onChoose={chooseCard} onClose={dismiss} />
    </View>
  );
}

/** Round button beside the shutter (scan history, manual search). */
function SideButton({
  icon,
  label,
  side,
  onPress,
}: {
  icon: IconName;
  label: string;
  side: 'left' | 'right';
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.sideButton,
        side === 'left' ? styles.sideLeft : styles.sideRight,
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}

const SHUTTER = 72;
const SIDE_BUTTON = 52;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'black' },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  title: { ...typography.title, color: colors.text, textAlign: 'center' },
  muted: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  primaryButton: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  primaryButtonText: { ...typography.subtitle, color: colors.background },
  shutter: {
    position: 'absolute',
    alignSelf: 'center',
    width: SHUTTER,
    height: SHUTTER,
    borderRadius: SHUTTER / 2,
    borderWidth: 4,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: SHUTTER - 16,
    height: SHUTTER - 16,
    borderRadius: (SHUTTER - 16) / 2,
    backgroundColor: colors.text,
  },
  sideButton: {
    position: 'absolute',
    bottom: spacing.xl + (SHUTTER - SIDE_BUTTON) / 2,
    width: SIDE_BUTTON,
    height: SIDE_BUTTON,
    borderRadius: SIDE_BUTTON / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  sideLeft: { left: spacing.xxl },
  sideRight: { right: spacing.xxl },
  pressed: { opacity: 0.7 },
  notice: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  noticeText: { ...typography.body, color: colors.warning, textAlign: 'center' },
});
