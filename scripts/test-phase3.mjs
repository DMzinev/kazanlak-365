import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const TEMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "k365-phase3-"));
const DATA_FILE = path.join(TEMP_DIR, "demo-data.json");
const BACKUP_DIR = path.join(TEMP_DIR, "backups");
const MOCK_PORT = 3298;
const APP_PORT = 3299;
const BASE_URL = `http://127.0.0.1:${APP_PORT}`;
const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;

let mockMode = "not_found"; // "not_found" | "ready" | "stable" | "rate_limit" (API 403, feed OK) | "outage"

function startMockGitHub() {
  const shaBody = [
    "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa  Kazanlak-365_2.0.0-beta.1_x64-setup.exe",
    "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb  Kazanlak-365_2.0.0-beta.1_x64_en-US.msi",
    "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc  Kazanlak-365_2.0.0-beta.1_android-arm64.apk",
    "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd  Kazanlak-365_2.0.0-beta.1_universal.dmg",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee  Kazanlak-365_2.0.0-beta.1_amd64.AppImage",
    "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff  Kazanlak-365_2.0.0-beta.1_amd64.deb",
  ].join("\n");

  const latestJsonBody = JSON.stringify({
    version: "2.0.0-beta.1",
    notes: "Initial beta release",
    pub_date: "2026-12-04T12:00:00Z",
    platforms: {
      "windows-x86_64": {
        url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_x64-setup.exe`,
        signature: "SIG_WIN_BETA_1",
      },
      "darwin-universal": {
        url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_universal.dmg`,
        signature: "SIG_MAC_BETA_1",
      },
      "linux-x86_64": {
        url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_amd64.AppImage`,
        signature: "SIG_LIN_BETA_1",
      },
    },
  });

  const mockSrv = http.createServer((req, res) => {
    const u = new URL(req.url || "/", MOCK_URL);
    if (u.pathname === "/repos/DMzinev/kazanlak-365/releases/latest" ||
        u.pathname === "/repos/DMzinev/kazanlak-365/releases") {
      const list = u.pathname.endsWith("/releases");
      if (mockMode === "not_found") {
        res.writeHead(list ? 200 : 404, { "Content-Type": "application/json" });
        res.end(JSON.stringify(list ? [] : { message: "Not Found" }));
        return;
      }
      if (mockMode === "rate_limit" || mockMode === "outage") {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: "API rate limit exceeded" }));
        return;
      }
      if (!list && mockMode !== "stable") {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: "Not Found" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      const release = {
          tag_name: list ? "v2.0.0-beta.1" : "v2.0.0",
          prerelease: list,
          draft: false,
          name: "Казанлък 365 (v2.0.0-beta.1)",
          html_url: "https://github.com/DMzinev/kazanlak-365/releases/tag/v2.0.0-beta.1",
          published_at: "2026-12-04T12:00:00Z",
          assets: [
            {
              name: "Kazanlak-365_2.0.0-beta.1_x64-setup.exe",
              size: 19339054,
              browser_download_url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_x64-setup.exe`,
            },
            {
              name: "Kazanlak-365_2.0.0-beta.1_x64-setup.exe.sig",
              size: 444,
              browser_download_url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_x64-setup.exe.sig`,
            },
            {
              name: "Kazanlak-365_2.0.0-beta.1_x64_en-US.msi",
              size: 21319680,
              browser_download_url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_x64_en-US.msi`,
            },
            {
              name: "Kazanlak-365_2.0.0-beta.1_android-arm64.apk",
              size: 22000000,
              browser_download_url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_android-arm64.apk`,
            },
            {
              name: "Kazanlak-365_2.0.0-beta.1_universal.dmg",
              size: 24500000,
              browser_download_url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_universal.dmg`,
            },
            {
              name: "Kazanlak-365_2.0.0-beta.1_amd64.AppImage",
              size: 72000000,
              browser_download_url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_amd64.AppImage`,
            },
            {
              name: "Kazanlak-365_2.0.0-beta.1_amd64.deb",
              size: 19500000,
              browser_download_url: `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_amd64.deb`,
            },
            {
              name: "SHA256SUMS.txt",
              size: shaBody.length,
              browser_download_url: `${MOCK_URL}/files/SHA256SUMS.txt`,
            },
            {
              name: "latest.json",
              size: latestJsonBody.length,
              browser_download_url: `${MOCK_URL}/files/latest.json`,
            },
          ],
        };
      res.end(JSON.stringify(list ? [{ draft: true, prerelease: true }, release] : release));
      return;
    }
    if (u.pathname === "/DMzinev/kazanlak-365/releases.atom" && mockMode === "rate_limit") {
      res.writeHead(200, { "Content-Type": "application/atom+xml" });
      res.end(`<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><link rel="alternate" type="text/html" href="https://github.com/DMzinev/kazanlak-365/releases/tag/v2.0.0-beta.1"/></entry>
<entry><link rel="alternate" type="text/html" href="https://github.com/DMzinev/kazanlak-365/releases/tag/v2.0.0-beta.0"/></entry>
<entry><link rel="alternate" type="text/html" href="https://github.com/DMzinev/kazanlak-365/releases/tag/v1.1.1"/></entry>
</feed>`);
      return;
    }
    if (u.pathname === "/files/SHA256SUMS.txt" ||
        u.pathname === "/DMzinev/kazanlak-365/releases/download/v2.0.0-beta.1/SHA256SUMS.txt") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(shaBody);
      return;
    }
    if (u.pathname === "/files/latest.json" ||
        u.pathname === "/DMzinev/kazanlak-365/releases/download/v2.0.0-beta.1/latest.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(latestJsonBody);
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });

  return new Promise((resolve) => {
    mockSrv.listen(MOCK_PORT, "127.0.0.1", () => resolve(mockSrv));
  });
}

function startAppServer() {
  const child = spawn(process.execPath, ["demo-server.mjs"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(APP_PORT),
      HOST: "127.0.0.1",
      K365_DATA_FILE: DATA_FILE,
      K365_BACKUP_DIR: BACKUP_DIR,
      K365_RELEASES_API_URL: `${MOCK_URL}/repos/DMzinev/kazanlak-365/releases/latest`,
      K365_RELEASES_WEB_URL: MOCK_URL,
      K365_RELEASE_CACHE_TTL_MS: "1000",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  return new Promise((resolve, reject) => {
    let logs = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("App server startup timed out.\n" + logs));
    }, 8000);
    child.stdout.on("data", (d) => {
      logs += d.toString();
      if (logs.includes("running at")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.stderr.on("data", (d) => (logs += d.toString()));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// After the cache expires, a ready release is served instantly while it refreshes in the background.
async function latestAfterRefresh() {
  const served = await (await fetch(`${BASE_URL}/api/releases/latest`)).json();
  await sleep(400);
  return { served, fresh: await (await fetch(`${BASE_URL}/api/releases/latest`)).json() };
}

async function run() {
  const mockSrv = await startMockGitHub();
  const appProc = await startAppServer();
  try {
    // Scenario A: No release yet (404 from GitHub)
    mockMode = "not_found";
    const relA = await (await fetch(`${BASE_URL}/api/releases/latest`)).json();
    assert.equal(relA.available, false);
    assert.equal(relA.status, "coming_soon");

    const dlPageA = await fetch(`${BASE_URL}/download`);
    assert.equal(dlPageA.status, 200);
    const dlHtmlA = await dlPageA.text();
    assert.ok(dlHtmlA.includes("Казанлък 365"));

    const winPend = await fetch(`${BASE_URL}/download/windows`, { redirect: "manual" });
    assert.equal(winPend.status, 302);
    assert.equal(winPend.headers.get("location"), "/download?os=windows&pending=1");

    const andPend = await fetch(`${BASE_URL}/download/android`, { redirect: "manual" });
    assert.equal(andPend.status, 302);
    assert.equal(andPend.headers.get("location"), "/download?os=android&pending=1");

    const iosPage = await fetch(`${BASE_URL}/download/ios`);
    assert.equal(iosPage.status, 200);
    const iosHtml = await iosPage.text();
    assert.ok(iosHtml.includes("Safari"));

    const assetLinks = await fetch(`${BASE_URL}/.well-known/assetlinks.json`);
    assert.equal(assetLinks.status, 200);
    assert.match(assetLinks.headers.get("content-type"), /application\/json/);
    const [assetLink] = await assetLinks.json();
    assert.equal(assetLink.target.package_name, "bg.kazanlak365.guide");
    assert.match(assetLink.target.sha256_cert_fingerprints[0], /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);

    const updNone = await fetch(`${BASE_URL}/api/releases/tauri-update/windows/x86_64/2.0.0`);
    assert.equal(updNone.status, 204);

    // Wait > 1s TTL so Scenario B refreshes cache cleanly
    await sleep(1100);
    mockMode = "ready";

    // Scenario B: Ready release with Win/Android/macOS/Linux + SHA256SUMS + latest.json
    const relB = await (await fetch(`${BASE_URL}/api/releases/latest`)).json();
    assert.equal(relB.available, true);
    assert.equal(relB.status, "ready");
    assert.equal(relB.tagName, "v2.0.0-beta.1");
    assert.equal(relB.platforms.windows.primary.sha256, "a".repeat(64));
    assert.equal(relB.platforms.android.primary.sha256, "c".repeat(64));
    assert.equal(relB.platforms.macos.primary.sha256, "d".repeat(64));
    assert.equal(relB.platforms.linux.primary.sha256, "e".repeat(64));
    assert.equal(relB.platforms.linux.deb.sha256, "f".repeat(64));

    const checks = [
      ["/download/windows", `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_x64-setup.exe`],
      ["/download/windows?format=msi", `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_x64_en-US.msi`],
      ["/download/android", `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_android-arm64.apk`],
      ["/download/macos", `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_universal.dmg`],
      ["/download/linux", `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_amd64.AppImage`],
      ["/download/linux?format=deb", `${MOCK_URL}/files/Kazanlak-365_2.0.0-beta.1_amd64.deb`],
    ];
    for (const [route, expectedLoc] of checks) {
      const r = await fetch(`${BASE_URL}${route}`, { redirect: "manual" });
      assert.equal(r.status, 302, `Expected 302 for ${route}`);
      assert.equal(r.headers.get("location"), expectedLoc, `Redirect mismatch on ${route}`);
    }

    const dlHtmlB = await (await fetch(`${BASE_URL}/download?lang=en`, { headers: { "User-Agent": "Android 14" } })).text();
    assert.match(dlHtmlB, /id="card-android"[\s\S]*?href="\/"[^>]*>Open the guide<\/a>/);
    assert.match(dlHtmlB, /href="\/download\/android"[^>]*>Download Android app<\/a>/);
    assert.ok(!/€0|PWA|Tauri|unsigned/.test(dlHtmlB), "download page must stay free of technical jargon");
    assert.ok(dlHtmlB.includes("c".repeat(64)));

    // Tauri updater checks
    const updOld = await fetch(`${BASE_URL}/api/releases/tauri-update/windows/x86_64/1.9.0`);
    assert.equal(updOld.status, 200);
    const updOldJson = await updOld.json();
    assert.equal(updOldJson.version, "2.0.0-beta.1");
    assert.equal(updOldJson.signature, "SIG_WIN_BETA_1");

    const updMac = await fetch(`${BASE_URL}/api/releases/tauri-update/darwin/aarch64/1.0.0`);
    assert.equal(updMac.status, 200);
    assert.equal((await updMac.json()).signature, "SIG_MAC_BETA_1");

    const updCur = await fetch(`${BASE_URL}/api/releases/tauri-update/windows/x86_64/2.0.0`);
    assert.equal(updCur.status, 204);

    // A published stable release takes precedence over prereleases.
    await sleep(1100);
    mockMode = "stable";
    const { served: swr, fresh: stable } = await latestAfterRefresh();
    assert.equal(swr.tagName, "v2.0.0-beta.1", "expired cache is served without waiting for GitHub");
    assert.equal(stable.tagName, "v2.0.0");

    // Scenario C: API rate-limited -> releases feed + release-download URLs (no API quota needed)
    await sleep(1100);
    mockMode = "rate_limit";
    const relC = (await latestAfterRefresh()).fresh;
    assert.equal(relC.available, true);
    assert.equal(relC.source, "feed");
    assert.equal(relC.tagName, "v2.0.0-beta.1");
    assert.equal(relC.platforms.android.primary.sha256, "c".repeat(64));
    const feedApk = await fetch(`${BASE_URL}/download/android`, { redirect: "manual" });
    assert.equal(feedApk.status, 302);
    assert.equal(
      feedApk.headers.get("location"),
      `${MOCK_URL}/DMzinev/kazanlak-365/releases/download/v2.0.0-beta.1/Kazanlak-365_2.0.0-beta.1_android-arm64.apk`
    );
    const feedUpd = await fetch(`${BASE_URL}/api/releases/tauri-update/windows/x86_64/1.9.0`);
    assert.equal(feedUpd.status, 200);
    assert.equal((await feedUpd.json()).signature, "SIG_WIN_BETA_1");

    // Scenario D: API and feed both down -> stale cache preserved cleanly without 500
    await sleep(1100);
    mockMode = "outage";
    const relD = (await latestAfterRefresh()).fresh;
    assert.equal(relD.available, true);
    assert.equal(relD.stale, true);

    // Scenario E: Web SPA intact + footer Download link + sw.js bypass
    const homeHtml = await (await fetch(`${BASE_URL}/`)).text();
    assert.ok(homeHtml.includes('href="/download"'));
    assert.ok(homeHtml.includes("serverVersion"));
    const swJs = await (await fetch(`${BASE_URL}/sw.js`)).text();
    assert.ok(swJs.includes('"/download"'));

    console.log("ALL PHASE 3 TESTS PASSED SUCCESSFULLY!");
  } finally {
    if (!appProc.killed) appProc.kill();
    await new Promise((r) => appProc.once("exit", r));
    await new Promise((r) => mockSrv.close(r));
    fs.rmSync(TEMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error("PHASE 3 TEST FAILED:", err);
  process.exit(1);
});
