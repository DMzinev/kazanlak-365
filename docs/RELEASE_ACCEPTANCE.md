# Release acceptance checklist

This is the single definition of "done" for a Kazanlak 365 release. A release is
accepted when every gate below passes. After that, nothing is re-checked until the
next version tag. A failed gate blocks acceptance until it is fixed and re-run.

## Exit rule

A release `vX.Y.Z` is **DONE** when:

1. The **Install smoke test (published release)** workflow is green for that release
   (Actions → *Install smoke test* → *Run workflow*).
2. The live site checks below pass.
3. The five manual Android checks are ticked on one real phone.

No further checking is needed after that. Re-run this list only when a new tag is
published or the server code changes.

## 1. Automated gates (install-smoke workflow)

| Gate | What it proves | Pass condition |
|---|---|---|
| Release integrity | Every file downloaded matches `SHA256SUMS.txt`; all four platforms present | `node scripts/verify-release.mjs` prints `RELEASE … VERIFIED` |
| Updater signatures | Every `latest.json` entry is signed by the key compiled into the app | Included in `verify-release.mjs` |
| Updater endpoint | Old apps are offered the new version; current apps get "no update" | 200 with the new version for `0.0.1`, 204 for the current version |
| Android signer | APK signing certificate matches `/.well-known/assetlinks.json` | `apksigner` SHA-256 found in assetlinks |
| Windows `.exe` | Silent install, launch (alive 20 s), clean uninstall | Job step green |
| Windows `.msi` | Per-machine install, launch, uninstall | Job step green |
| macOS `.dmg` | Mount, copy to Applications, launch (alive 20 s) | Job step green |
| Linux `.deb` | Install on Ubuntu 22.04 and 24.04, launch with a full-size app window, remove | `PASS deb window shown` |
| Linux `.AppImage` | Launch on Ubuntu 22.04 and 24.04 with a full-size app window | `PASS appimage window shown` |
| Android `.apk` | Install on Android 14 emulator, launch, tap Map and return home, `kazanlak365://` place link opens the place page (warm start), verified https App Link opens the same page from a cold start, no app crash | `.github/scripts/android-smoke.sh` exits 0 |

Every installer is downloaded through the public `/download/...` links, the same way
a visitor gets it. Screenshots are uploaded as workflow artifacts.

Last full run: v2.0.1, run 47371506903 - all 7 jobs green.

## 2. Live site gates

| Gate | Pass condition | Last result (v2.0.0) |
|---|---|---|
| Page speed | Home and `/download` respond in under 1 s | about 0.3 s |
| Download redirect | `/download/<os>` returns 302 to the GitHub release in under 1 s | about 0.3 s |
| Download speed | Installers come from the GitHub CDN | 5–8 MB/s from this machine |
| HTTPS and headers | HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | Pass (HSTS added) |
| No open redirect | `/download/evil`, `?format=https://evil.com`, `//evil.com` never redirect off GitHub | Pass |
| Admin protection | All `/api/admin/*` routes return 401 without login; wrong password is rejected | Pass (10 routes, forged cookie, bad login) |
| Devices | 7-environment browser QA (Android phone/tablet, iPhone, iPad, Windows, macOS, Linux) | 0 issues |
| Nav download link | Visible on every device size, opens the right recommended card in BG and EN | Pass |

## 3. Manual Android checks (one real phone, about 10 minutes)

These need real hardware (GPS, camera) and cannot be automated for free.

- [ ] Install the APK from `/download` on the phone ("Install unknown apps" prompt appears and the app opens).
- [ ] GPS check-in works at (or with location near) a site.
- [ ] Scanning a site QR code with the in-app scanner collects the stamp.
- [ ] Tapping a `https://kazanlak-365.onrender.com/places/...` link in a chat or email opens the app, not the browser.
- [ ] Installing a newer APK over the old one keeps progress (badges and stamps remain).

## Notes

- Windows and macOS installers are unsigned (free distribution), so the first launch shows
  a SmartScreen or Gatekeeper prompt. The download page explains the one-time step.
- A silent MSI install without admin rights fails with exit code 1603. This is expected.
  Interactive installs show the normal admin prompt.
- After a shared link opens the app, Android BACK returns to the app that sent the link.
  This is normal Android behaviour.
- iOS uses the Safari web app (`/download/ios`). There is no native iOS build.
- Native builds allow inline event handlers through `script-src-attr` because the
  shared interface currently uses them. Tauri's script hashes otherwise disable
  the buttons; this exception permits injected event handlers as well, so removing
  inline handlers is the longer-term security improvement.
