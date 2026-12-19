import { appTooOld, compareVersions } from '@momu/shared';

/** The rider app sends its own version in this header on every call. */
export const APP_VERSION_HEADER = 'x-app-version';

/**
 * App updates (doc 03 R-APP-01). Set on the server until the admin Settings screen exists
 * (doc 04 A-SET-04):
 *   RIDER_MIN_APP_VERSION     older apps must update before going Available (empty: no check)
 *   RIDER_LATEST_APP_VERSION  newest app; older ones see "Update available" (defaults to the minimum)
 *   RIDER_APP_DOWNLOAD_URL    where the newest APK can be downloaded
 */
export function riderAppInfo(version: string | undefined) {
  const minVersion = process.env.RIDER_MIN_APP_VERSION?.trim() || null;
  const latestVersion = process.env.RIDER_LATEST_APP_VERSION?.trim() || minVersion;
  return {
    version: version?.trim() || null,
    minVersion,
    latestVersion,
    downloadUrl: process.env.RIDER_APP_DOWNLOAD_URL?.trim() || null,
    updateRequired: appTooOld(version, minVersion),
    updateAvailable: latestVersion
      ? compareVersions(version?.trim() || '0', latestVersion) < 0
      : false,
  };
}
