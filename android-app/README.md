# n0gym · Android app

Offline Android APK of the n0gym web app (repo root). The web files are copied into the APK
and run in the system WebView via [Capacitor](https://capacitorjs.com): no server, no Chrome,
no Google Play. Data lives in the app's own IndexedDB on the device.

- Package: `com.n0shell.n0gym`
- Version: `versionCode` / `versionName` in `android/app/build.gradle`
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

1. Bump `versionCode` (+1) and `versionName` in `android/app/build.gradle`,
   `version` in `../config.js` and `CACHE_VERSION` in `../sw.js`.
2. `npm run apk`
3. Create a GitHub release with the APK attached as **`n0gym.apk`**, so this link always points
   to the latest one: https://github.com/n0shell/n0gym/releases/latest/download/n0gym.apk
