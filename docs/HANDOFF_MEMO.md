# Kazanlak 365 — Cross-Platform Release & Handoff Memo

This document captures the complete architecture, current phase status, local build setup, GitHub Actions release secrets, and remaining Phase 4–5 steps for **Казанлък 365** (`DMzinev/kazanlak-365`).

---

## 1. Core Decisions & Hard Constraints
- **Budget:** Strictly **€0** — zero paid code-signing certificates, zero Apple Developer account, zero Google Play console account, zero external paid databases, zero new npm dependencies.
- **Live Web App (Same Domain Preserved):** `https://kazanlak-365.onrender.com/` remains 100% intact (all 34 landmarks/events/producers, `r1` 40.8 km & `r2` 30.9 km interactive routes, 34 bespoke circular passport badges + profile avatar unlock, anti-cheat GPS + QR check-in, Admin CRUD & QR studio).
- **Distribution Architecture:** Same-domain portal on Render (`https://kazanlak-365.onrender.com/download`) with `302` redirects (`/download/windows`, `/download/android`, `/download/macos`, `/download/linux`) pointing to **GitHub Releases** binary assets (plus `/download/ios` Safari PWA guide and `/api/releases/tauri-update/:target/:arch/:current_version`).
- The download service uses GitHub's latest stable release when available; if none exists, it falls back to the most recently listed published prerelease.
- **Tauri Bundle Identifier:** `bg.kazanlak365.guide` (safe across Windows, macOS, Linux, and Android).
- **No Native iOS (`.ipa`):** Intentionally skipped to maintain the €0 budget. iPhone/iPad users install the full-screen Safari PWA via `/download/ios`. See [IOS_NATIVE_ENABLEMENT.md](./IOS_NATIVE_ENABLEMENT.md) if native iOS is ever desired later.
- Android GPS and QR scanning use the WebView Geolocation and camera APIs, with Android runtime permissions declared by the release workflow; no additional npm plugins are required. The `kazanlak365://` scheme is registered for mobile, and the bridge retrieves the launch URL after registering its event listener.
- **Verified HTTPS App Links:** `https://kazanlak-365.onrender.com/places/…` and `/passport…` open the Android app (`appLink: true`). `demo-server.mjs` serves `/.well-known/assetlinks.json` for package `bg.kazanlak365.guide` with the persistent signing certificate's SHA-256 (`3B:DC:1F:…:4E:0D`). Set the Render env `ANDROID_CERT_SHA256` (comma-separated) only if the keystore is ever rotated.
- **Signing material (outside Git, in `C:\Users\dimmiz\.tauri\`):** `kazanlak365.key` (updater), `kazanlak365-android.p12` (PKCS12, alias `kazanlak365`), and `kazanlak365-android.password.txt`. Back these up privately. Losing the Android keystore means users must uninstall to upgrade, and App Links break. All five Actions secrets (`TAURI_SIGNING_PRIVATE_KEY`, `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`) are configured on `DMzinev/kazanlak-365`. The original .NET-generated file (`kazanlak365-android.dotnet-original.p12`, same key) stored the private key under a Windows container GUID alias, which `apksigner` rejects; the active file was re-wrapped with JDK `keytool -importkeystore -destalias kazanlak365`. Keep any future keystore Java-generated.
- **Mobile capabilities:** `capabilities/default.json` is shared by all platforms. `updater:default` lives in `capabilities/desktop.json` (`platforms: windows, macOS, linux`) because the updater plugin is not compiled for Android; putting it in the shared file breaks the Android build script.
- **Release download resilience:** `server/releases.mjs` uses the GitHub REST API first (set the Render env `GITHUB_TOKEN` to a read-only token to raise the quota). If the API fails (for example, the 60/h unauthenticated limit on Render's shared IP), it falls back to the public `releases.atom` feed plus `releases/download/<tag>/SHA256SUMS.txt` and `latest.json`, which have no API quota. `/api/releases/latest` reports `source: "api"` or `"feed"`.
- **Release notes:** `.github/RELEASE_NOTES.md` is the bilingual template (`__TAG__` placeholder) used when the workflow creates a release.

---

## 2. Phase Status Overview

| Phase | Scope | Status |
|---|---|---|
| **Phase 1** | Shared SPA (`web/`), vendored `leaflet@1.9.4`, precomputed OSRM offline routes, CORS + Bearer/`X-K365-Passport` dual auth, hardened JSON store (`schema_version: 1`, atomic writes, 10 rotating backups, Admin export/restore), Service Worker | **Complete & Live on Render** |
| **Phase 2** | Tauri v2 Desktop (`src-tauri/`), `bg.kazanlak365.guide`, Ed25519 updater keypair, `native-bridge.js` wiring, local Windows `.exe` (18.44 MiB) & `.msi` (20.33 MiB) verified | **Complete & Pushed** |
| **Phase 3** | Render `/download` hub + `/download/:os` redirects + `/api/releases/*` (`server/releases.mjs`), footer Download App link, `.github/workflows/release-apps.yml` (Windows, **Android APK**, macOS Universal `.dmg`, Linux `.AppImage`/`.deb`, `SHA256SUMS.txt`, `latest.json`), tests | **Complete & Live on Render** |
| **Phase 4** | Android WebView GPS/QR permission wiring, `kazanlak365://` cold/warm deep links, persistent signing keystore, verified HTTPS App Links (`assetlinks.json`). CI `v2.0.0-beta.1` APK built and signed (`3B:DC:…:4E:0D`); physical-device check remains | **Beta APK published** |
| **Phase 5** | In-app desktop update prompt + `k365_install_update` (download, verify signature, install, relaunch). Verified locally end-to-end (`2.0.0-beta.1` NSIS → `2.0.0` via a signed mock feed). `v2.0.0-beta.1` published with all platforms, `latest.json`, and `SHA256SUMS.txt`. Remaining: final `v2.0.0` tag | **Ready to tag** |

---

## 3. Local Windows Build Notes (Important Environment Quirks)
- **`registry.npmjs.org` is sinkholed (`0.0.0.0` / `::1`) on this Windows PC:** Do **not** rely on `npx @tauri-apps/cli@2` locally — `cargo-tauri.exe` v2.13.0 is installed directly at `C:\Users\dimmiz\.cargo\bin\cargo-tauri.exe`.
- **Rust GNU/UCRT Linker Match:** The host has `MartinStorsjo.LLVM-MinGW.UCRT` (`clang` + `lld`), while `x86_64-pc-windows-gnu` mixes MSVCRT `crt2.o` causing a PE `.idata` crash in `tauri` build scripts. Therefore local Windows builds must use Rust's `stable-x86_64-pc-windows-gnullvm` toolchain via:
  ```powershell
  node scripts/tauri-build-win.mjs
  ```
- **Rust Tests Locally:**
  ```powershell
  cd src-tauri
  cargo +stable-x86_64-pc-windows-gnullvm test
  ```
- **Server / Integration Tests:**
  ```powershell
  npm run test:phase1
  npm run test:phase3
  ```
- **gnullvm runtime DLLs:** `scripts/tauri-build-win.mjs` statically links `libunwind` (`-C target-feature=+crt-static`) and bundles `WebView2Loader.dll` from the `webview2-com-sys` crate as a resource. Without these, *installed* local builds fail to start (`0xC0000135` / "WebView2Loader.dll was not found"). CI uses MSVC and needs neither.
- **MSI + prerelease versions:** WiX only accepts numeric versions. The release workflow maps `X.Y.Z-label.N` → MSI `X.Y.Z.N` on Windows (for example, `2.0.0-beta.1` → `2.0.0.1`). NSIS keeps the full semver, and the updater feed (`latest.json`) prefers the NSIS installer.
- **PowerShell 5 encoding:** never round-trip `tauri.conf.json` with `Get-Content`/`Set-Content`; they corrupt the Cyrillic window title. For test builds, override fields with `--config '{"version":"…"}'` instead.

---

## 4. Required GitHub Actions Secrets Before Cutting `v2.0.0-beta.1`

### Required (for Tauri signed auto-updates `latest.json`)
Your Ed25519 keypair is stored **outside Git** at `C:\Users\dimmiz\.tauri\kazanlak365.key` (private) and `.pub` (already embedded in `src-tauri/tauri.conf.json`).
Add to **GitHub Repo → Settings → Secrets and variables → Actions**:
- `TAURI_SIGNING_PRIVATE_KEY`: Exact contents of `C:\Users\dimmiz\.tauri\kazanlak365.key`
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: Leave unset / empty string `""` (key was generated without a password)

Copy private key to clipboard on Windows PowerShell:
```powershell
Get-Content "$env:USERPROFILE\.tauri\kazanlak365.key" -Raw | Set-Clipboard
```

### Optional (Persistent €0 Android Release Keystore)
Without Android secrets, `.github/workflows/release-apps.yml` automatically generates a free self-signed release keystore during each build (installs fine on first install, though Android requires uninstalling before upgrading to a differently-signed `.apk`). To keep the **same** signing identity across all future Android upgrades at €0 cost, generate one persistent `.jks` keystore locally once:
```powershell
keytool -genkeypair -v -keystore "$env:USERPROFILE\.tauri\kazanlak365-android.jks" -alias kazanlak365 -keyalg RSA -keysize 2048 -validity 10000 -storepass "CHANGE_ME" -keypass "CHANGE_ME" -dname "CN=Kazanlak 365, O=Kazanlak 365 Guide, L=Kazanlak, C=BG"
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.tauri\kazanlak365-android.jks")) | Set-Clipboard
```
Then add GitHub Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS` (`kazanlak365`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`.

Each Android build prints the APK signing certificate's SHA-256 fingerprint to the job summary (via `apksigner verify --print-certs`). When the persistent keystore is used, put that fingerprint into `/.well-known/assetlinks.json`. If the ephemeral fallback keystore is used, the job emits a warning instead.

---

## 5. Cutting First Release Tag & Remaining Roadmap
1. Set `TAURI_SIGNING_PRIVATE_KEY` in GitHub Secrets.
2. Set `src-tauri/tauri.conf.json` to the exact prerelease version and verify all platform builds before publishing. The workflow rejects a tag that does not match that version or the checked-out commit. `main` is set to `2.0.1`; bump to the next version (for example `2.0.2`) before the next tag.
3. Push pre-release tag:
   ```powershell
   git tag v2.0.0-beta.1
   git push origin v2.0.0-beta.1
   ```
4. Monitor GitHub Actions workflow **Build & Publish Kazanlak 365 Releases** (`build-desktop` for Windows/macOS/Linux + `build-android` for `.apk` + `publish-checksums`).
5. Verify `https://kazanlak-365.onrender.com/download` redirects cleanly for `/download/windows`, `/download/android`, `/download/macos`, `/download/linux`.
6. **Phase 4 Next:** Install the CI `.apk` on an Android phone and verify runtime GPS permission/check-in, QR camera permission/scanning, cold/warm `kazanlak365://` links, and that `https://kazanlak-365.onrender.com/places/…` links open the app. This does not change the iOS Safari PWA-only decision.

7. **Phase 5:** Bump `tauri.conf.json` to `2.0.0`, then tag and push `v2.0.0` as a stable release. Installed betas show a bilingual "new version available" card about 4 s after launch (Windows, macOS, and Linux desktop only; "Later" hides it for the session). Choosing install downloads the signed installer, installs it, and relaunches the app. Render `/download` prefers stable releases over prereleases automatically.
8. **Acceptance:** After every release, run the **Install smoke test (published release)** workflow and follow [`RELEASE_ACCEPTANCE.md`](RELEASE_ACCEPTANCE.md). It defines when a release is done. `node scripts/verify-release.mjs [tag]` checks checksums and updater signatures locally.
