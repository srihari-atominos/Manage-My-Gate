/**
 * Compare two dotted version strings (semver-like: "1.2.0" vs "1.10.0").
 * Negative if a < b, 0 if equal, positive if a > b.
 */
export const compareVersions = (a = '0.0.0', b = '0.0.0') => {
  const parse = (v) =>
    String(v || '0')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);

  for (let i = 0; i < len; i += 1) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na < nb) return -1;
    if (na > nb) return 1;
  }
  return 0;
};

/**
 * True when a registered device is still on an older build than `release`, or its version is unknown.
 * Android compares build numbers. iOS build numbers differ from the release's, so it compares versions.
 */
export const needsUpdate = (device, release) => {
  if (release.platform === 'android' && device?.versionCode && release.versionCode) {
    return Number(device.versionCode) < Number(release.versionCode);
  }
  if (device?.appVersion && release.version) {
    return compareVersions(device.appVersion, release.version) < 0;
  }
  return true;
};
