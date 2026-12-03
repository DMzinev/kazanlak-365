import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const TEMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "k365-phase1-"));
const DATA_FILE = path.join(TEMP_DIR, "demo-data.json");
const BACKUP_DIR = path.join(TEMP_DIR, "backups");
const TEST_PORT = 3199;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function startServer() {
  const child = spawn(process.execPath, ["demo-server.mjs"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(TEST_PORT),
      HOST: "127.0.0.1",
      K365_DATA_FILE: DATA_FILE,
      K365_BACKUP_DIR: BACKUP_DIR,
      K365_MAX_BACKUPS: "10",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  return new Promise((resolve, reject) => {
    let logs = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Server startup timed out.\n" + logs));
    }, 8000);

    child.stdout.on("data", (d) => {
      logs += d.toString();
      if (logs.includes("running at")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.stderr.on("data", (d) => {
      logs += d.toString();
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      if (code !== null && !logs.includes("running at")) {
        reject(new Error(`Server exited early (${code}).\n${logs}`));
      }
    });
  });
}

async function stopServer(child) {
  if (!child || child.killed) return;
  child.kill();
  await new Promise((r) => child.once("exit", r));
}

async function runTests() {
  let srv = null;
  try {
    srv = await startServer();

    // 1. Health + counts + static assets
    const hRes = await fetch(`${BASE_URL}/api/health`);
    assert.equal(hRes.status, 200);
    const hJson = await hRes.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.counts.routes, 2);
    const totalPlaces = hJson.counts.landmarks + hJson.counts.events + hJson.counts.producers;
    assert.equal(totalPlaces, 34, `Expected 34 places, got ${totalPlaces}`);

    for (const staticPath of [
      "/web/app.js",
      "/web/styles.css",
      "/web/native-bridge.js",
      "/web/offline-store.js",
      "/web/bootstrap-state.js",
      "/web/precomputed-routes.json",
      "/vendor/leaflet/leaflet.js",
      "/vendor/leaflet/leaflet.css",
      "/sw.js",
      "/manifest.json",
      "/images/apple-touch-icon.png",
    ]) {
      const r = await fetch(`${BASE_URL}${staticPath}`);
      assert.equal(r.status, 200, `Static asset failed: ${staticPath}`);
    }

    // Check precomputed routes have real geometries
    const preRoutes = await (await fetch(`${BASE_URL}/web/precomputed-routes.json`)).json();
    assert.equal(preRoutes.routes.r1.length, 4);
    assert.equal(preRoutes.routes.r2.length, 4);
    assert.ok(preRoutes.routes.r1[0].coords.length > 20, "Expected detailed road coords in precomputed r1");

    // 2. CORS checks
    const optOk = await fetch(`${BASE_URL}/api/demo/state`, {
      method: "OPTIONS",
      headers: { Origin: "http://tauri.localhost" },
    });
    assert.equal(optOk.status, 204);
    assert.equal(optOk.headers.get("access-control-allow-origin"), "http://tauri.localhost");

    const evilRes = await fetch(`${BASE_URL}/api/health`, {
      headers: { Origin: "https://evil.example" },
    });
    assert.equal(evilRes.headers.get("access-control-allow-origin"), null);

    // 3. Dual Auth: Bearer adminToken without cookies
    const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@kazanlak365.bg", password: "Kazanlak365!" }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.ok(loginJson.adminToken && loginJson.adminToken.length > 20, "Expected adminToken");
    const authHeaders = {
      Authorization: `Bearer ${loginJson.adminToken}`,
      "Content-Type": "application/json",
    };

    const qrRes = await fetch(`${BASE_URL}/api/admin/qr`, { headers: authHeaders });
    assert.equal(qrRes.status, 200);
    const qrJson = await qrRes.json();
    const tombItem = qrJson.items.find((i) => i.slug === "kazanlak-thracian-tomb");
    assert.ok(tombItem, "Expected tomb QR item");
    const tombToken = new URL("https://example.com" + tombItem.scanPath).searchParams.get("t");

    // 4. Dual Auth: Passport verification returning passportToken & header persistence
    const verifyRes = await fetch(`${BASE_URL}/api/stamps/verify`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        slug: "kazanlak-thracian-tomb",
        token: tombToken,
        adminTest: true,
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyJson = await verifyRes.json();
    assert.equal(verifyJson.valid, true);
    assert.ok(verifyJson.passportToken && verifyJson.passportToken.length > 20, "Expected passportToken");

    const stateWithPassport = await fetch(`${BASE_URL}/api/demo/state`, {
      headers: { "X-K365-Passport": verifyJson.passportToken },
    });
    const stateJson = await stateWithPassport.json();
    assert.equal(stateJson.passport.length, 1);
    assert.equal(stateJson.passport[0].slug, "kazanlak-thracian-tomb");

    // 5. Hardened Store + 10-backup rotation cap
    for (let i = 0; i < 12; i++) {
      const r = await fetch(`${BASE_URL}/api/admin/settings`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          demoLocation: { enabled: true, lat: 42.62, lng: 25.39, radiusM: 300 + i, label: `Rot-${i}` },
        }),
      });
      assert.equal(r.status, 200);
    }
    const statusRes = await fetch(`${BASE_URL}/api/admin/backup/status`, { headers: authHeaders });
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.schemaVersion, 1);
    assert.equal(statusJson.backupCount, 10, `Expected max 10 rotating backups, got ${statusJson.backupCount}`);

    // Verify no leftover .tmp files
    const tempFiles = fs.readdirSync(TEMP_DIR).concat(fs.readdirSync(BACKUP_DIR)).filter((n) => n.endsWith(".tmp"));
    assert.equal(tempFiles.length, 0, "Expected zero leftover .tmp files");

    // 6. Export backup + tamper rejection + delete/restore preserving original secret
    const exportRes = await fetch(`${BASE_URL}/api/admin/backup/export`, { headers: authHeaders });
    assert.equal(exportRes.status, 200);
    const exportPayload = await exportRes.json();
    assert.ok(exportPayload.integrity && exportPayload.integrity.length === 64, "Expected SHA-256 integrity hash");

    // Tamper 1 field without updating integrity
    const tampered = structuredClone(exportPayload);
    tampered.data.places[0].nameBg = "TAMPERED";
    const tamperRes = await fetch(`${BASE_URL}/api/admin/backup/restore`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(tampered),
    });
    assert.equal(tamperRes.status, 400, "Expected tampered backup to be rejected");

    // Create a custom place and verify restore brings back pre-custom count AND tomb works
    const addRes = await fetch(`${BASE_URL}/api/admin/places`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        nameBg: "Тестов обект",
        nameEn: "Test Place",
        kind: "landmark",
        lat: 42.621,
        lng: 25.394,
      }),
    });
    assert.equal(addRes.status, 201);
    const deleteRes = await fetch(`${BASE_URL}/api/admin/places/p1`, {
      method: "DELETE",
      headers: authHeaders,
    });
    assert.equal(deleteRes.status, 200);

    const restoreRes = await fetch(`${BASE_URL}/api/admin/backup/restore`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(exportPayload),
    });
    assert.equal(restoreRes.status, 200);
    const restoreJson = await restoreRes.json();
    assert.equal(restoreJson.placesCount, 34);

    // Original physical QR token for tomb still verifies after restore
    const verifyAfterRestore = await fetch(`${BASE_URL}/api/stamps/verify`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ slug: "kazanlak-thracian-tomb", token: tombToken, adminTest: true }),
    });
    assert.equal(verifyAfterRestore.status, 200);
    assert.equal((await verifyAfterRestore.json()).valid, true);

    // 7. Corruption recovery test across server restart
    await stopServer(srv);
    srv = null;

    // Make a distinctive mutation first so we verify the latest backup (after restore + mutation) recovers!
    srv = await startServer();
    const mutRes = await fetch(`${BASE_URL}/api/admin/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        demoLocation: { enabled: true, lat: 42.65, lng: 25.38, radiusM: 450, label: "RecoveredLabel" },
      }),
    });
    assert.equal(mutRes.status, 200);
    await stopServer(srv);
    srv = null;

    // Corrupt primary demo-data.json intentionally
    fs.writeFileSync(DATA_FILE, "{broken-json-corrupt!", "utf8");

    // Restart server — storeAdapter must auto-recover from latest valid backup
    srv = await startServer();
    const recState = await (await fetch(`${BASE_URL}/api/demo/state`)).json();
    assert.equal(recState.places.length, 34);
    assert.equal(recState.demoLocation.label, "RecoveredLabel");
    assert.equal(recState.demoLocation.radiusM, 450);

    // 8. Check dist-app bundle has zero unpkg.com
    const distHtml = fs.readFileSync(path.join(ROOT, "dist-app", "index.html"), "utf8");
    assert.equal(distHtml.includes("unpkg.com"), false, "dist-app/index.html must not reference unpkg.com");

    console.log("ALL PHASE 1 TESTS PASSED SUCCESSFULLY!");
  } finally {
    await stopServer(srv);
    fs.rmSync(TEMP_DIR, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error("PHASE 1 TEST FAILED:", err);
  process.exit(1);
});
