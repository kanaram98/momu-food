# Building the Momu Rider APK

Riders install the app by hand (no Play Store). The APK is built on Expo's free build
service (EAS Build, free plan: a limited number of Android builds a month, slower queue).

## One time

1. Make a free account at https://expo.dev (no card needed).
2. In this folder, log in: `npx eas-cli login`
3. Link the app to the account: `npx eas-cli init` (adds the project id to app.json; commit it).

## Each new version

1. In `app.json`, raise `version` (e.g. 0.1.0 → 0.2.0) and `android.versionCode` by 1.
2. Build: `npx eas-cli build --platform android --profile test`
3. When it finishes, Expo shows a download link and a QR code for the APK. Riders open it on
   the phone and allow "Install unknown apps" for the browser once.
4. To make older copies update: on Render, set `RIDER_LATEST_APP_VERSION` (and
   `RIDER_MIN_APP_VERSION` once the old one must stop) and `RIDER_APP_DOWNLOAD_URL`.

The `test` profile talks to the test server and shows the fake test numbers. A profile for
the real pilot comes when the pilot server is ready.

## After installing

Open the app → Setup: allow location **all the time**, allow notifications, turn off
battery saving and allow auto-start. Without these, offers can't ring with the screen off.
