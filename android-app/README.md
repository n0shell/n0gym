# n0gym · Android app

Offline Android APK of the n0gym web app (repo root). The web files are copied into the APK
and run in the system WebView via [Capacitor](https://capacitorjs.com): no server, no Chrome,
no Google Play. Data lives in the app's own IndexedDB on the device.

- Package: `com.n0shell.n0gym` (applicationId and Java namespace)
- Version: read at build time from `version` in [`../config.js`](../config.js). `versionName` is that
  version and `versionCode` is `major*10000 + minor*100 + patch` (3.0 → 30000). Nothing else to edit.
- Native plugins (used from the web code through `window.Capacitor.Plugins`, no bundler):
  `@capacitor/local-notifications` (rest timer alert with the screen locked),
  `@capacitor/filesystem` + `@capacitor/share` (exporting the backup and sharing routines).
- Own plugin (no npm package): `IncomingPlugin.java`, registered in `MainActivity`. It receives
  files and links from other apps («Open with n0gym» on a `.n0gym` / `.n0r` / `.json` file, the
  share menu, and `https://n0gym.n0shell.es/#/r/...` links), copies the file to `cache/incoming/` and
  tells the web code, which validates and imports it (`share.js`).
- Icons and splash: generated from `assets/` with `@capacitor/assets`

## Requirements

- Node
- Android Studio (Android SDK + its bundled JDK)

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
npm install
```

## Test build

```powershell
npm run sync                                # copy the web app into www/ and update android/
cd android; .\gradlew.bat assembleDebug     # no key needed
```

APK: `android/app/build/outputs/apk/debug/app-debug.apk`

Or open the `android/` folder in Android Studio and press **Run**.

## Release build (signed)

1. Create the signing key once. Keep `n0gym.keystore` and its password backed up outside this
   PC: every future update must be signed with the same key.
   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore n0gym.keystore -alias n0gym -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=n0gym, OU=n0shell, O=n0shell, C=ES"
   ```
2. Copy `keystore.properties.example` to `keystore.properties` and put the password in it.
   Both files are git-ignored.
3. Build:
   ```powershell
   npm run apk
   ```
   APK: `android/app/build/outputs/apk/release/app-release.apk`

## Publishing a new version

1. Change `version` in `../config.js` (for example `3.0` → `3.1`). That's the only place.
2. `npm install` (only if `package.json` changed) and `npm run apk`.
3. Create a GitHub release whose **tag is exactly that version** (`3.1`, no `v`) with the APK
   attached as **`n0gym.apk`**. The app compares that tag with its own version to tell users
   that a new APK is available, and this link always points to the latest one:
   https://github.com/n0shell/n0gym/releases/latest/download/n0gym.apk
4. Push to `main`: GitHub Pages serves the new web version, and installed PWAs show
   «new version, reload».

## Routine links open the app (App Links)

The manifest asks Android to open `https://n0gym.n0shell.es/...` links in the APK. Android only
does it automatically when the site proves it trusts the app, with
[`/.well-known/assetlinks.json`](../.well-known/assetlinks.json) (served by GitHub Pages thanks to
`include: [.well-known]` in `_config.yml`).

1. Get the SHA-256 fingerprint of the release key:
   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -list -v -keystore n0gym.keystore -alias n0gym
   ```
2. Copy the `SHA256:` line (format `AB:CD:...`) into `sha256_cert_fingerprints` in
   `.well-known/assetlinks.json` and push to `main`.
3. Check it: https://n0gym.n0shell.es/.well-known/assetlinks.json

Until then the links open in the browser. On Android 12+ each user can still enable them by hand:
Settings → Apps → n0gym → Open by default → Add link.
