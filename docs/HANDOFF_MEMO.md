# Kazanlak 365 — Cross-Platform Release & Handoff Memo

This document captures the complete architecture, current phase status, local build setup, GitHub Actions release secrets, and remaining Phase 4–5 steps for **Казанлък 365** (`DMzinev/kazanlak-365`).

---

## 1. Core Decisions & Hard Constraints
- **Budget:** Strictly **€0** — zero paid code-signing certificates, zero Apple Developer account, zero Google Play console account, zero external paid databases, zero new npm dependencies.
- **Live Web App (Same Domain Preserved):** `https://kazanlak-365.onrender.com/` remains 100% intact (all 34 landmarks/events/producers, `r1` 40.8 km & `r2` 30.9 km interactive routes, 34 bespoke circular passport badges + profile avatar unlock, anti-cheat GPS + QR check-in, Admin CRUD & QR studio).
- **Distribution Architecture:** Same-domain portal on Render (`https://kazanlak-365.onrender.com/download`) with `302` redirects (`/download/windows`, `/download/android`, `/download/macos`, `/download/linux`) pointing to **GitHub Releases** binary assets (plus `/download/ios` Safari PWA guide and `/api/releases/tauri-update/:target/:arch/:current_version`).
- **Tauri Bundle Identifier:** `bg.kazanlak365.guide` (safe across Windows, macOS, Linux, and Android).
- **No Native iOS (`.ipa`):** Intentionally skipped to maintain the €0 budget. iPhone/iPad users install the full-screen Safari PWA via `/download/ios`. See [IOS_NATIVE_ENABLEMENT.md](./IOS_NATIVE_ENABLEMENT.md) if native iOS is ever desired later.

---

## 2. Phase Status Overview

| Phase | Scope | Status |
|---|---|---|
| **Phase 1** | Shared SPA (`web/`), vendored `leaflet@1.9.4`, precomputed OSRM offline routes, CORS + Bearer/`X-K365-Passport` dual auth, hardened JSON store (`schema_version: 1`, atomic writes, 10 rotating backups, Admin export/restore), Service Worker | **Complete & Live on Render** |
| **Phase 2** | Tauri v2 Desktop (`src-tauri/`), `bg.kazanlak365.guide`, Ed25519 updater keypair, `native-bridge.js` wiring, local Windows `.exe` (18.44 MiB) & `.msi` (20.33 MiB) verified | **Complete & Pushed** |
| **Phase 3** | Render `/download` hub + `/download/:os` redirects + `/api/releases/*` (`server/releases.mjs`), footer Download App link, `.github/workflows/release-apps.yml` (Windows, **Android APK**, macOS Universal `.dmg`, Linux `.AppImage`/`.deb`, `SHA256SUMS.txt`, `latest.json`), tests | **Complete & Live on Render** |
| **Phase 4** | On-device Android testing + native Android Geolocation / Barcode Scanner plugin tuning + Android App Links (`/.well-known/assetlinks.json` served by Render) | **Next Up** |
| **Phase 5** | Final production release tag `v2.0.0`, auto-updater end-to-end verification (`v2.0.0-beta.1` → `v2.0.0`), final docs polish | **Planned** |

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

---

## 5. Cutting First Release Tag & Remaining Roadmap
1. Set `TAURI_SIGNING_PRIVATE_KEY` in GitHub Secrets.
2. Push pre-release tag:
   ```powershell
   git tag v2.0.0-beta.1
   git push origin v2.0.0-beta.1
   ```
3. Monitor GitHub Actions workflow **Build & Publish Kazanlak 365 Releases** (`build-desktop` for Windows/macOS/Linux + `build-android` for `.apk` + `publish-checksums`).
4. Verify `https://kazanlak-365.onrender.com/download` redirects cleanly for `/download/windows`, `/download/android`, `/download/macos`, `/download/linux`.
5. **Phase 4 Next:** Install the CI `.apk` on an Android phone, verify GPS check-in & QR scanner UX (add `@tauri-apps/plugin-geolocation` / `@tauri-apps/plugin-barcode-scanner` + `/.well-known/assetlinks.json` App Links if desired), then run **Phase 5** to tag `v2.0.0`!
