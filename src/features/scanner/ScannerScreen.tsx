import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { Component, Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  Text,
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
  usePhotoOutput,
} from 'react-native-vision-camera';
import { processImageTextRecognition, useTextRecognition } from 'react-native-vision-camera-mlkit';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, type IconName } from '@/components/ui/Icon';
import { CardSheet } from '@/features/card-detail/CardSheet';
import { t } from '@/i18n';
import { colors, radius, spacing, typography } from '@/theme';

import { ScanOverlay } from './components/ScanOverlay';
import { guideFrame } from './geometry';
import { useCardScanner } from './hooks/useCardScanner';
import { hashPhotoArt } from './phash/hashPhoto';

/** With no stable match after this long, try the pHash fallback (photo + artwork). */
const PHASH_FALLBACK_MS = 1500;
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
          <Text style={styles.primaryButtonText}>{canRequestPermission ? t.scanner.allowCamera : t.scanner.openSettings}</Text>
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
  const capturingRef = useRef(false);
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

  // Worklet on the camera thread: OCR the frame and send the text to the JS thread.
  // dropFramesWhileBusy (default) drops frames while ML Kit is busy;
  // the final rate is limited by useCardScanner (MIN_INTERVAL_MS).
  const frameOutput = useFrameOutput({
    targetResolution: CommonResolutions.HD_16_9,
    pixelFormat: 'yuv',
    onFrame(frame) {
      'worklet';
      try {
        const result = textRecognition(frame, { outputOrientation: 'portrait' });
        if (result.text.length > 0) scheduleOnRN(onLiveText, result.text);
      } finally {
        frame.dispose();
      }
    },
  });

  const photoOutput = usePhotoOutput({ qualityPrioritization: 'speed' });

  /**
   * Photo → high-resolution OCR + artwork pHash (if the catalog has hashes).
   * `silent`: automatic fallback attempt; shows no notice if it fails.
   */
  const capture = useCallback(
    async (silent: boolean) => {
      if (capturingRef.current || isLocked()) return;
      capturingRef.current = true;
      setCapturing(true);
      if (!silent) setNotice(null);
      try {
        // The photo is only read, never kept: no shutter sound (where the region allows it).
        const file = await photoOutput.capturePhotoToFile({ enableShutterSound: false }, {});
        const uri = file.filePath.startsWith('file://') ? file.filePath : `file://${file.filePath}`;
        const [ocr, artHashes] = await Promise.all([
          processImageTextRecognition(uri, { language: 'LATIN' }).then((r) => r.text, () => ''),
          hasArtHashes && view.width > 0
            ? hashPhotoArt(uri, view, guide).catch((e: unknown) => {
                console.warn('[scanner] pHash failed', e);
                return [];
              })
            : Promise.resolve([]),
        ]);
        const found = await onCapture({ text: ocr, artHashes });
        if (!found && !silent) setNotice(t.scanner.notRecognized);
      } catch (e) {
        if (!silent) setNotice(t.scanner.captureFailed);
        console.warn('[scanner] capture failed', e);
      } finally {
        capturingRef.current = false;
        setCapturing(false);
      }
    },
    // guide is derived from view
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasArtHashes, isLocked, onCapture, photoOutput, view],
  );

  // pHash fallback (foils/glare): if OCR doesn't stabilize in ~1.5 s, take a photo automatically.
  // Only while the live OCR sees some text: no photos of an empty table.
  const cameraActive = focused && appActive;
  useEffect(() => {
    if (!cameraActive || !hasArtHashes || hit || status === 'loading') return;
    const timer = setInterval(() => {
      if (seesText()) void capture(true);
    }, PHASH_FALLBACK_MS);
    return () => clearInterval(timer);
  }, [cameraActive, hasArtHashes, hit, status, capture, seesText]);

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
        outputs={[frameOutput, photoOutput]}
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
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            void capture(false);
          }}
          style={({ pressed }) => [styles.shutter, { bottom: spacing.xl }, pressed && { transform: [{ scale: 0.94 }] }]}>
          {capturing ? <ActivityIndicator color={colors.background} /> : <View style={styles.shutterInner} />}
        </Pressable>
      )}
      {!hit && (
        <>
          <SideButton icon="history" label={t.scanner.history} side="left" onPress={() => router.push('/scan-history')} />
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
      style={({ pressed }) => [styles.sideButton, side === 'left' ? styles.sideLeft : styles.sideRight, pressed && styles.pressed]}>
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
