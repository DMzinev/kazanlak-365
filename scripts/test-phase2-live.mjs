import assert from "node:assert/strict";

const LIVE_URL = "https://kazanlak-365.onrender.com";
const TAURI_ORIGIN = "http://tauri.localhost";

async function main() {
  console.log(`[test-phase2-live] Testing live Render backend from native origin ${TAURI_ORIGIN}...`);

  // 1. OPTIONS preflight
  const optRes = await fetch(`${LIVE_URL}/api/demo/state`, {
    method: "OPTIONS",
    headers: { Origin: TAURI_ORIGIN },
  });
  assert.equal(optRes.status, 204, `Expected OPTIONS 204, got ${optRes.status}`);
  assert.equal(
    optRes.headers.get("access-control-allow-origin"),
    TAURI_ORIGIN,
    "Expected exact CORS allow-origin header on preflight"
  );

  // 2. Public state fetch from Tauri origin
  const stateRes = await fetch(`${LIVE_URL}/api/demo/state`, {
    headers: { Origin: TAURI_ORIGIN },
  });
  assert.equal(stateRes.status, 200);
  assert.equal(stateRes.headers.get("access-control-allow-origin"), TAURI_ORIGIN);
  const stateJson = await stateRes.json();
  assert.ok(String(stateJson.serverVersion || "").startsWith("2.0.0"), `Unexpected serverVersion: ${stateJson.serverVersion}`);
  assert.equal(stateJson.places.length, 34);
  assert.equal(stateJson.routes.length, 2);

  // 3. Admin login returning Bearer token (no cookie jar needed)
  const adminEmail = process.env.ADMIN_EMAIL || "admin@kazanlak365.bg";
  const adminPassword = process.env.ADMIN_PASSWORD || "Kazanlak365!";
  const loginRes = await fetch(`${LIVE_URL}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: TAURI_ORIGIN },
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  assert.equal(loginRes.status, 200, "Admin login must succeed on live Render");
  const loginJson = await loginRes.json();
  assert.ok(loginJson.adminToken && loginJson.adminToken.length > 20, "Expected Bearer adminToken");

  const authHeaders = {
    Origin: TAURI_ORIGIN,
    Authorization: `Bearer ${loginJson.adminToken}`,
    "Content-Type": "application/json",
  };

  // 4. Admin QR list, backup status, and backup export via Bearer token
  const [qrRes, bkStatusRes, bkExportRes] = await Promise.all([
    fetch(`${LIVE_URL}/api/admin/qr`, { headers: authHeaders }),
    fetch(`${LIVE_URL}/api/admin/backup/status`, { headers: authHeaders }),
    fetch(`${LIVE_URL}/api/admin/backup/export`, { headers: authHeaders }),
  ]);
  assert.equal(qrRes.status, 200);
  assert.equal(bkStatusRes.status, 200);
  assert.equal(bkExportRes.status, 200);

  const qrJson = await qrRes.json();
  const bkStatus = await bkStatusRes.json();
  const bkExport = await bkExportRes.json();
  assert.equal(bkStatus.schemaVersion, 1);
  assert.ok(bkExport.integrity && bkExport.integrity.length === 64, "Expected SHA-256 export integrity digest");

  const tomb = qrJson.items.find((i) => i.slug === "kazanlak-thracian-tomb");
  assert.ok(tomb, "Expected kazanlak-thracian-tomb QR entry");
  const tombToken = new URL("https://example.com" + tomb.scanPath).searchParams.get("t");

  // 5. Verify passport stamp via Bearer + check X-K365-Passport persistence without cookies
  const verifyRes = await fetch(`${LIVE_URL}/api/stamps/verify`, {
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

  const passportStateRes = await fetch(`${LIVE_URL}/api/demo/state`, {
    headers: {
      Origin: TAURI_ORIGIN,
      "X-K365-Passport": verifyJson.passportToken,
    },
  });
  assert.equal(passportStateRes.status, 200);
  const passportState = await passportStateRes.json();
  assert.equal(passportState.passport.length, 1);
  assert.equal(passportState.passport[0].slug, "kazanlak-thracian-tomb");

  // 6. Clean up via passport reset
  const resetRes = await fetch(`${LIVE_URL}/api/passport/reset`, {
    method: "POST",
    headers: {
      Origin: TAURI_ORIGIN,
      "X-K365-Passport": verifyJson.passportToken,
    },
  });
  assert.equal(resetRes.status, 200);
  const resetJson = await resetRes.json();
  assert.deepEqual(resetJson.passport, []);

  console.log("ALL PHASE 2 LIVE RENDER CHECKS PASSED!");
}

main().catch((err) => {
  console.error("PHASE 2 LIVE CHECK FAILED:", err);
  process.exit(1);
});
