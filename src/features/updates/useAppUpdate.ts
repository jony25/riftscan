import Constants from 'expo-constants';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { getMeta, setMeta } from '@/db/repositories/meta.repo';
import type { Db } from '@/db/types';

import {
  GITHUB_HEADERS,
  LATEST_RELEASE_URL,
  parseLatestRelease,
  shouldCheckForUpdate,
  updateToOffer,
  type AppRelease,
} from './appRelease';
import { canInstallApk, deleteInstalledApk, downloadAndInstallApk } from './installApk';

const CHECKED_AT_KEY = 'update_checked_at';
const RELEASE_KEY = 'update_latest_release';
const DISMISSED_KEY = 'update_dismissed_version';
const REQUEST_TIMEOUT_MS = 15_000;

const CURRENT_VERSION = Constants.expoConfig?.version ?? null;

/** Asks GitHub for the latest release when a check is due and stores it. Fails silently offline. */
async function checkLatestRelease(db: Db): Promise<void> {
  if (!shouldCheckForUpdate(Date.now(), await getMeta(db, CHECKED_AT_KEY))) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(LATEST_RELEASE_URL, { headers: { ...GITHUB_HEADERS }, signal: controller.signal });
    // 404 = no published release: nothing to offer, and still a successful check.
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    const release = res.ok ? parseLatestRelease(await res.json()) : null;
    await setMeta(db, RELEASE_KEY, release ? JSON.stringify(release) : '');
    await setMeta(db, CHECKED_AT_KEY, new Date().toISOString());
  } finally {
    clearTimeout(timer);
  }
}

async function readOffer(db: Db): Promise<AppRelease | null> {
  const [stored, dismissed] = await Promise.all([getMeta(db, RELEASE_KEY), getMeta(db, DISMISSED_KEY)]);
  let release: AppRelease | null = null;
  try {
    release = stored ? parseStoredRelease(JSON.parse(stored)) : null;
  } catch {
    release = null;
  }
  return updateToOffer(release, CURRENT_VERSION, dismissed);
}

/**
 * Fallback when the app can't install the APK itself: the URL the APK link redirects to. The GitHub app verifies github.com links, so where it's installed it
 * would take `github.com/…/releases/download/…` instead of the browser; the signed
 * release-assets.githubusercontent.com URL it redirects to (valid for a few minutes) goes to the browser,
 * which downloads the APK. Falls back to the original link.
 */
async function resolveDownloadUrl(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': GITHUB_HEADERS['User-Agent'] },
      signal: controller.signal,
    });
    return res.ok && res.url ? res.url : url;
  } catch {
    return url;
  } finally {
    clearTimeout(timer);
  }
}

function parseStoredRelease(raw: unknown): AppRelease | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.version !== 'string' || typeof r.pageUrl !== 'string') return null;
  return { version: r.version, pageUrl: r.pageUrl, apkUrl: typeof r.apkUrl === 'string' ? r.apkUrl : null };
}

/**
 * A newer version published on GitHub, if there is one: checked on mount and when the app comes back to the
 * foreground (at most every few hours). `install` downloads the APK inside the app and opens Android's
 * installer (`progress` 0–1 meanwhile), or the browser download if that fails; `dismiss` hides this version.
 */
export function useAppUpdate() {
  const db = useSQLiteContext();
  const [update, setUpdate] = useState<AppRelease | null>(null);
  /** Download progress (0–1) while an update is being fetched, null otherwise. */
  const [progress, setProgress] = useState<number | null>(null);

  // The APK that installed this version is no longer needed.
  useEffect(() => deleteInstalledApk(CURRENT_VERSION), []);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      // Show what is already known at once, then refresh it from GitHub.
      void readOffer(db).then((offer) => !cancelled && setUpdate(offer));
      checkLatestRelease(db)
        .then(() => readOffer(db))
        .then((offer) => !cancelled && setUpdate(offer))
        .catch((e: unknown) => console.warn('[updates] check failed', e));
    };
    run();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') run();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [db]);

  const install = useCallback(() => {
    if (!update) return;
    if (!update.apkUrl) {
      void Linking.openURL(update.pageUrl);
      return;
    }
    const { apkUrl, version } = update;
    const openInBrowser = () =>
      resolveDownloadUrl(apkUrl)
        .then((url) => Linking.openURL(url))
        .catch((e: unknown) => console.warn('[updates] could not open the download', e));
    setProgress(0);
    const download = canInstallApk
      ? downloadAndInstallApk(apkUrl, version, setProgress).catch((e: unknown) => {
          console.warn('[updates] in-app install failed, using the browser', e);
          return openInBrowser();
        })
      : openInBrowser();
    void download.finally(() => setProgress(null));
  }, [update]);

  const openNotes = useCallback(() => {
    if (update) void Linking.openURL(update.pageUrl);
  }, [update]);

  const dismiss = useCallback(() => {
    if (!update) return;
    setUpdate(null);
    void setMeta(db, DISMISSED_KEY, update.version);
  }, [db, update]);

  return { update, currentVersion: CURRENT_VERSION, progress, install, openNotes, dismiss };
}
