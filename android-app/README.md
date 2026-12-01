# n0gym-app

Offline Android APK of the n0gym web app (repo root). The web files are copied into the APK
and run in the system WebView via Capacitor: no server, no Chrome, no Google Play.
Data lives in the app's own IndexedDB on the device.

## Build

Requirements: Node, Android Studio (SDK + its bundled JDK).

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
npm install
npm run sync            # copy the web app into www/ and update android/
cd android; .\gradlew.bat assembleDebug    # test APK, no key needed
```

Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Release (signed)

1. Create a key once (keep it and its password safe, you need it for every update):
   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore n0gym.keystore -alias n0gym -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Copy `keystore.properties.example` to `keystore.properties` and fill it in.
3. `npm run apk` → `android/app/build/outputs/apk/release/app-release.apk`

For each new version bump `versionCode` / `versionName` in `android/app/build.gradle`.
