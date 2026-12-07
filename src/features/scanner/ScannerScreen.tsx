import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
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

import { CardSheet } from '@/features/card-detail/CardSheet';
import { colors, radius, spacing, typography } from '@/theme';

import { ScanOverlay } from './components/ScanOverlay';
import { guideFrame } from './geometry';
import { useCardScanner } from './hooks/useCardScanner';
import { hashPhotoArt } from './phash/hashPhoto';

/** Sin match estable tras este tiempo, se intenta el respaldo por pHash (foto + ilustración). */
const PHASH_FALLBACK_MS = 1500;

export function ScannerScreen() {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();

  if (!hasPermission) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Necesitamos la cámara</Text>
        <Text style={styles.muted}>RiftScan usa la cámara para reconocer tus cartas. Todo se procesa en el móvil.</Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => (canRequestPermission ? requestPermission() : Linking.openSettings())}>
          <Text style={styles.primaryButtonText}>{canRequestPermission ? 'Permitir cámara' : 'Abrir ajustes'}</Text>
        </Pressable>
      </View>
    );
  }
  return <ScannerCamera />;
}

function ScannerCamera() {
  const device = useCameraDevice('back');
  const insets = useSafeAreaInsets();
  const { status, progress, hit, hasArtHashes, onLiveText, onCapture, chooseCard, reset, isLocked } = useCardScanner();
  const [capturing, setCapturing] = useState(false);
  const capturingRef = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState({ width: 0, height: 0 });
  const guide = guideFrame(view.width, view.height);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView({ width, height });
  }, []);

  // La cámara solo corre con la pestaña visible y la app en primer plano.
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

  // Worklet en el hilo de cámara: OCR del frame y envío del texto al hilo JS.
  // dropFramesWhileBusy (por defecto) descarta frames mientras ML Kit trabaja;
  // el ritmo final lo limita useCardScanner (MIN_INTERVAL_MS).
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
   * Foto → OCR de alta resolución + pHash de la ilustración (si el catálogo tiene hashes).
   * `silent`: intento automático de respaldo; no muestra avisos si falla.
   */
  const capture = useCallback(
    async (silent: boolean) => {
      if (capturingRef.current || isLocked()) return;
      capturingRef.current = true;
      setCapturing(true);
      if (!silent) setNotice(null);
      try {
        const file = await photoOutput.capturePhotoToFile({}, {});
        const uri = file.filePath.startsWith('file://') ? file.filePath : `file://${file.filePath}`;
        const [ocr, artHash] = await Promise.all([
          processImageTextRecognition(uri, { language: 'LATIN' }).then((r) => r.text, () => ''),
          hasArtHashes && view.width > 0
            ? hashPhotoArt(uri, view, guide).catch((e: unknown) => {
                console.warn('[scanner] pHash failed', e);
                return null;
              })
            : Promise.resolve(null),
        ]);
        const found = await onCapture({ text: ocr, artHash });
        if (!found && !silent) setNotice('No reconozco la carta. Prueba con más luz o sin reflejos.');
      } catch (e) {
        if (!silent) setNotice('No se pudo capturar la foto.');
        console.warn('[scanner] capture failed', e);
      } finally {
        capturingRef.current = false;
        setCapturing(false);
      }
    },
    // guide se deriva de view
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasArtHashes, isLocked, onCapture, photoOutput, view],
  );

  // Respaldo pHash (foils/brillos): si el OCR no estabiliza en ~1.5 s, foto automática.
  const cameraActive = focused && appActive;
  useEffect(() => {
    if (!cameraActive || !hasArtHashes || hit || status === 'loading') return;
    const timer = setInterval(() => void capture(true), PHASH_FALLBACK_MS);
    return () => clearInterval(timer);
  }, [cameraActive, hasArtHashes, hit, status, capture]);

  const dismiss = useCallback(() => {
    setNotice(null);
    reset();
  }, [reset]);

  if (!device) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>No se encontró una cámara trasera.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container} onLayout={onLayout}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={cameraActive}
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
          accessibilityLabel="Capturar carta"
          disabled={capturing || status === 'loading'}
          onPress={() => void capture(false)}
          style={({ pressed }) => [styles.shutter, { bottom: spacing.xl }, pressed && { transform: [{ scale: 0.94 }] }]}>
          {capturing ? <ActivityIndicator color={colors.background} /> : <View style={styles.shutterInner} />}
        </Pressable>
      )}

      <CardSheet hit={hit} onChoose={chooseCard} onClose={dismiss} />
    </View>
  );
}

const SHUTTER = 72;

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
