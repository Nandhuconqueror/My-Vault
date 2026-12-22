# MyVault — Pinned Development Environment (Phase 0)

## Pinned Tooling & Framework Versions

| Component | Version / Requirement |
|---|---|
| React Native | `0.89.1` (Bare CLI, no Expo) |
| React | `19.3.0` |
| TypeScript | `^6.0.3` |
| Node.js | `v22.23.2` (`>= 22.11.0`) |
| npm | `10.9.8` |
| Git | `2.46.0.windows.1` |
| Android Package ID | `com.myvault.app` |
| Android `minSdkVersion` | `24` (Android 7.0) |
| Android `compileSdkVersion` | `37` |
| Android `targetSdkVersion` | `37` |
| Android `buildToolsVersion` | `37.0.0` |
| Android `ndkVersion` | `28.2.13676358` |
| Kotlin | `2.3.21` |
| Gradle Wrapper | `9.4.1` |

## Required Local Prerequisites (Android Build & Device Testing)

1. **Java Development Kit (JDK 17)** — Required by Gradle / Android Gradle Plugin. Set `JAVA_HOME` and add `%JAVA_HOME%\bin` to `PATH`.
2. **Android Studio & Android SDK** — Install Android SDK Platform 37, Build-Tools `37.0.0`, NDK `28.2.13676358`, and Android SDK Platform-Tools (`adb`). Set `ANDROID_HOME` (typically `%LOCALAPPDATA%\Android\Sdk`) and add `platform-tools` to `PATH`.
3. **Physical Android Device** — Developer Options and Wireless Debugging enabled (`adb pair` / `adb connect`).
