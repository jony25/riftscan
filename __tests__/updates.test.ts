import {
  compareVersions,
  parseLatestRelease,
  parseVersion,
  releaseFromPageUrl,
  shouldCheckForUpdate,
  UPDATE_CHECK_INTERVAL_MS,
  updateToOffer,
} from '@/features/updates/appRelease';

const githubRelease = {
  tag_name: 'v1.4.0',
  html_url: 'https://github.com/jony25/riftscan/releases/tag/v1.4.0',
  draft: false,
  prerelease: false,
  assets: [
    { name: 'notes.txt', browser_download_url: 'https://example.com/notes.txt' },
    { name: 'RiftScan-1.4.0.apk', browser_download_url: 'https://example.com/RiftScan-1.4.0.apk' },
  ],
};

describe('app versions', () => {
  it('parses and compares versions', () => {
    expect(parseVersion('v1.3.2')).toEqual([1, 3, 2]);
    expect(parseVersion('1.4')).toEqual([1, 4, 0]);
    expect(parseVersion('latest')).toBeNull();
    expect(compareVersions('1.4.0', '1.3.2')).toBeGreaterThan(0);
    expect(compareVersions('1.3.10', '1.3.9')).toBeGreaterThan(0);
    expect(compareVersions('v1.3.2', '1.3.2')).toBe(0);
    expect(compareVersions('1.2.0', '1.3.2')).toBeLessThan(0);
    expect(compareVersions('nonsense', '1.3.2')).toBe(0);
  });
});

describe('latest release from the website redirect', () => {
  it('reads the tag and builds the APK link', () => {
    expect(releaseFromPageUrl('https://github.com/jony25/riftscan/releases/tag/v1.4.0')).toEqual({
      version: '1.4.0',
      pageUrl: 'https://github.com/jony25/riftscan/releases/tag/v1.4.0',
      apkUrl: 'https://github.com/jony25/riftscan/releases/download/v1.4.0/RiftScan-1.4.0.apk',
    });
    expect(releaseFromPageUrl('https://github.com/jony25/riftscan/releases/tag/v2.0.1/')?.version).toBe('2.0.1');
  });

  it('is null when the redirect is not a release page', () => {
    // No published release: GitHub redirects to the releases list.
    expect(releaseFromPageUrl('https://github.com/jony25/riftscan/releases')).toBeNull();
    expect(releaseFromPageUrl('https://github.com/jony25/riftscan/releases/latest')).toBeNull();
    expect(releaseFromPageUrl('https://github.com/jony25/riftscan/releases/tag/nightly')).toBeNull();
    expect(releaseFromPageUrl('https://example.com/a/b/releases/tag/v1.4.0')).toBeNull();
  });
});

describe('latest release', () => {
  it('reads the version, page and APK from the GitHub response', () => {
    expect(parseLatestRelease(githubRelease)).toEqual({
      version: '1.4.0',
      pageUrl: 'https://github.com/jony25/riftscan/releases/tag/v1.4.0',
      apkUrl: 'https://example.com/RiftScan-1.4.0.apk',
    });
    expect(parseLatestRelease({ ...githubRelease, assets: [] })?.apkUrl).toBeNull();
  });

  it('ignores drafts, prereleases and anything else', () => {
    expect(parseLatestRelease({ ...githubRelease, draft: true })).toBeNull();
    expect(parseLatestRelease({ ...githubRelease, prerelease: true })).toBeNull();
    expect(parseLatestRelease({ ...githubRelease, tag_name: 'nightly' })).toBeNull();
    expect(parseLatestRelease({ message: 'Not Found' })).toBeNull();
    expect(parseLatestRelease(null)).toBeNull();
  });

  it('checks again only after the interval', () => {
    const now = Date.parse('2026-12-13T12:00:00Z');
    expect(shouldCheckForUpdate(now, null)).toBe(true);
    expect(shouldCheckForUpdate(now, new Date(now - 60_000).toISOString())).toBe(false);
    expect(shouldCheckForUpdate(now, new Date(now - UPDATE_CHECK_INTERVAL_MS).toISOString())).toBe(true);
    expect(shouldCheckForUpdate(now, new Date(now + 3_600_000).toISOString())).toBe(true); // clock went back
    expect(shouldCheckForUpdate(now, 'garbage')).toBe(true);
  });

  it('offers only a newer version the user has not dismissed', () => {
    const release = parseLatestRelease(githubRelease);
    expect(updateToOffer(release, '1.3.2', null)).toBe(release);
    expect(updateToOffer(release, '1.4.0', null)).toBeNull();
    expect(updateToOffer(release, '1.5.0', null)).toBeNull();
    expect(updateToOffer(release, '1.3.2', '1.4.0')).toBeNull();
    expect(updateToOffer(release, '1.3.2', '1.3.3')).toBe(release); // dismissed an older one
    expect(updateToOffer(release, null, null)).toBeNull();
    expect(updateToOffer(null, '1.3.2', null)).toBeNull();
  });
});
