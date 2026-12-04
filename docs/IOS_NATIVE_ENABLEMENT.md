# Native iOS Enablement Guide (Deferred — €0 Launch Path Active)

For the €0 `v2.0` release, iPhone/iPad users receive the **full-screen Safari PWA** (`manifest.json`, `apple-touch-icon.png`, and offline Service Worker `/sw.js`), because Apple does not permit sideloading native `.ipa` builds from a website without paid Apple developer infrastructure.

No changes to the shared SPA (`web/`) or Render backend (`demo-server.mjs`, `server/`) are needed if you decide to ship a native iOS App Store / TestFlight build later.

## Prerequisites When Enabling Native iOS Later
1. **Apple Developer Program Membership** (~\$99/year).
2. **macOS Build Host + Xcode** (e.g., `macos-latest` GitHub Actions runner) with App Store Connect API key + Distribution certificate & provisioning profile secrets.

## Enabling Steps (Future)
1. **Initialize Tauri iOS Target:**
   ```bash
   npx tauri ios init
   ```
2. **Configure `Info.plist` Usage Descriptions** inside `src-tauri/gen/apple/`:
   - `NSCameraUsageDescription`: Required for live QR plaque scanning.
   - `NSLocationWhenInUseUsageDescription`: Required for anti-cheat on-site GPS passport stamps.
3. **Register Native iOS Plugin Handlers in [`web/native-bridge.js`](../web/native-bridge.js):**
   - Already structured with isolated hooks (`isNative()`, `getPlatform()`, `getCurrentPosition()`, `openExternalUrl()`, `hapticTick()`, `saveFile()`).
   - Enable `@tauri-apps/plugin-barcode-scanner` and `@tauri-apps/plugin-geolocation` capabilities for iOS WKWebView (`tauri://localhost`, already allow-listed in [`server/cors-auth.mjs`](../server/cors-auth.mjs)).
4. **Universal Links on Render:**
   - Serve `/.well-known/apple-app-site-association` on `demo-server.mjs` containing your `<TEAM_ID>.bg.kazanlak365.guide` entry so scanning a physical `/passport?checkin=...` QR plaque launches the iOS app directly.
5. **Update `/download/ios`:** Point `/download/ios` to your public TestFlight or App Store URL once approved.
