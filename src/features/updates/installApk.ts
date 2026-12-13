import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { Platform } from 'react-native';

const APK_MIME = 'application/vnd.android.package-archive';
/** Intent.FLAG_GRANT_READ_URI_PERMISSION: lets the package installer read our content:// URI. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

const apkFile = (version: string) => new File(Paths.cache, `RiftScan-${version}.apk`);

/** Whether the app can download and install an update by itself (Android only). */
export const canInstallApk = Platform.OS === 'android';

/**
 * Downloads the APK into the app's cache and opens Android's installer on it ("Update this app?"). The
 * first time, Android asks to allow RiftScan to install apps (REQUEST_INSTALL_PACKAGES in app.json).
 * `onProgress` gets 0–1 while downloading.
 */
export async function downloadAndInstallApk(
  url: string,
  version: string,
  onProgress: (fraction: number) => void,
): Promise<void> {
  const target = apkFile(version);
  const file = await File.downloadFileAsync(url, target, {
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (totalBytes > 0) onProgress(Math.min(1, bytesWritten / totalBytes));
    },
  });
  await startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri,
    type: APK_MIME,
    flags: FLAG_GRANT_READ_URI_PERMISSION,
  });
}

/** Deletes the APK of the installed version, left in the cache by the update that installed it. */
export function deleteInstalledApk(version: string | null): void {
  if (!canInstallApk || !version) return;
  try {
    const file = apkFile(version);
    if (file.exists) file.delete();
  } catch (e: unknown) {
    console.warn('[updates] could not delete the old APK', e);
  }
}
