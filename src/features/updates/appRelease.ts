/**
 * New app versions come from the GitHub releases of the repo: the latest published release (drafts are
 * hidden from the API) carries the APK. Pure functions, no React Native imports.
 */
const REPO_URL = 'https://github.com/jony25/riftscan';
export const LATEST_RELEASE_URL = 'https://api.github.com/repos/jony25/riftscan/releases/latest';
/**
 * Fallback when the API refuses (60 requests an hour per IP, shared by everyone behind a mobile carrier's
 * NAT): the website redirects this to the latest release's page, `…/releases/tag/v1.4.0`.
 */
export const LATEST_RELEASE_PAGE_URL = `${REPO_URL}/releases/latest`;
export const GITHUB_HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': 'RiftScan' } as const;

/** Check at most this often (GitHub allows 60 unauthenticated requests an hour per IP). */
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export interface AppRelease {
  /** '1.4.0', without the tag's 'v'. */
  version: string;
  /** The release page (notes and every download). */
  pageUrl: string;
  /** Direct download of the APK, if the release has one. */
  apkUrl: string | null;
}

/** '1.4.0' or 'v1.4.0' → [1, 4, 0]; null if it isn't a version. */
export function parseVersion(text: string): number[] | null {
  const m = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(text.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null;
}

/** > 0 if `a` is newer than `b`, < 0 if older, 0 if equal or either isn't a version. */
export function compareVersions(a: string, b: string): number {
  const va = parseVersion(a);
  const vb = parseVersion(b);
  if (!va || !vb) return 0;
  for (let i = 0; i < 3; i++) if (va[i] !== vb[i]) return va[i] - vb[i];
  return 0;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

/** GitHub's `releases/latest` response → the release, or null if it doesn't look like one. */
export function parseLatestRelease(raw: unknown): AppRelease | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const tag = str(r.tag_name);
  const pageUrl = str(r.html_url);
  if (!tag || !pageUrl || !parseVersion(tag) || r.draft === true || r.prerelease === true) return null;
  const assets = Array.isArray(r.assets) ? r.assets : [];
  const apk = assets.find(
    (a): a is Record<string, unknown> =>
      typeof a === 'object' && a !== null && /\.apk$/i.test(str((a as Record<string, unknown>).name) ?? ''),
  );
  return { version: tag.replace(/^v/i, ''), pageUrl, apkUrl: apk ? str(apk.browser_download_url) : null };
}

/**
 * The latest release from the page `LATEST_RELEASE_PAGE_URL` redirected to: the tag gives the version and
 * the APK follows the name every release uses (`RiftScan-1.4.0.apk`). Null if it isn't a release page (with
 * no published release GitHub redirects to the releases list).
 */
export function releaseFromPageUrl(url: string): AppRelease | null {
  const m = /^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/tag\/([^/?#]+)\/?(?:[?#].*)?$/.exec(url);
  const tag = m ? decodeURIComponent(m[1]) : null;
  if (!tag || !parseVersion(tag)) return null;
  const version = tag.replace(/^v/i, '');
  return {
    version,
    pageUrl: `${REPO_URL}/releases/tag/${tag}`,
    apkUrl: `${REPO_URL}/releases/download/${tag}/RiftScan-${version}.apk`,
  };
}

/** Whether a check is due: never checked, or the last one is older than the interval (or in the future). */
export function shouldCheckForUpdate(now: number, checkedAt: string | null): boolean {
  if (!checkedAt) return true;
  const last = Date.parse(checkedAt);
  return Number.isNaN(last) || last > now || now - last >= UPDATE_CHECK_INTERVAL_MS;
}

/** The release to offer: newer than the installed version and not dismissed by the user. */
export function updateToOffer(
  release: AppRelease | null,
  currentVersion: string | null,
  dismissedVersion: string | null,
): AppRelease | null {
  if (!release || !currentVersion || compareVersions(release.version, currentVersion) <= 0) return null;
  if (dismissedVersion && compareVersions(release.version, dismissedVersion) <= 0) return null;
  return release;
}
