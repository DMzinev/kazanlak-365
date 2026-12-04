# Казанлък 365 · Kazanlak 365 — __TAG__

Безплатни директни инсталации за Windows, Android, macOS и Linux. iOS: инсталирайте като уеб приложение от Safari.
Free direct installers for Windows, Android, macOS, and Linux. iOS: install as a web app from Safari.

**Най-лесно / Easiest:** https://kazanlak-365.onrender.com/download

| Платформа · Platform | Файл · File |
|---|---|
| Windows 10/11 (x64) | `*_x64-setup.exe` (recommended, auto-updates) or `*_x64_en-US.msi` |
| Android 7+ (arm64) | `*_android-arm64.apk` |
| macOS (Intel & Apple Silicon) | `*_universal.dmg` |
| Linux (x64) | `*_amd64.AppImage` or `*_amd64.deb` |
| iPhone / iPad | https://kazanlak-365.onrender.com/download/ios (Safari → Share → Add to Home Screen) |

## Първо стартиране · First launch

The builds are free and **not code-signed by a paid authority**, so your OS will warn you the first time:

- **Windows (SmartScreen):** click **More info → Run anyway**. Desktop builds update themselves from inside the app.
- **macOS (Gatekeeper):** right-click the app → **Open → Open**. Or run `xattr -dr com.apple.quarantine "/Applications/Kazanlak 365.app"`.
- **Android:** allow **Install unknown apps** for your browser or file manager when prompted. Later releases install over this one and keep your passport, because they are signed with the same key.
- **Linux:** `chmod +x *.AppImage` and run it, or `sudo apt install ./*_amd64.deb`.

## Проверка · Verify

Every file is listed with its SHA-256 hash in `SHA256SUMS.txt`:

- Windows (PowerShell): `Get-FileHash <file> -Algorithm SHA256`
- macOS/Linux: `shasum -a 256 <file>`

Android signing certificate (SHA-256):
`3B:DC:1F:01:E9:7B:97:79:4E:25:ED:B4:7D:07:F0:4C:84:AE:24:A6:D4:A0:D1:4E:F1:F5:20:EF:80:E1:4E:0D`
