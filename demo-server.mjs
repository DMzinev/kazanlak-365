import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  DEFAULT_STRICT_GPS,
  BOUNDS,
  isInsideKazanlak,
  INITIAL_DATA,
  sanitizePlace,
} from "./server/seed-data.mjs";
import { createStoreAdapter } from "./server/store-adapter.mjs";
import {
  getCorsHeaders,
  timingSafeStringEqual,
  createAuthHelpers,
} from "./server/cors-auth.mjs";
import { createReleaseService, renderDownloadPageHtml } from "./server/releases.mjs";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = process.cwd();
const APP_VERSION = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "src-tauri", "tauri.conf.json"), "utf8")).version; } catch { return "2.0.1"; }
})();
const PUBLIC_DIR = path.resolve(ROOT, "public");
const WEB_DIR = path.resolve(ROOT, "web");
const INDEX_HTML_PATH = path.join(WEB_DIR, "index.html");
const DATA_FILE = process.env.K365_DATA_FILE
  ? path.resolve(process.env.K365_DATA_FILE)
  : path.join(ROOT, "demo-data.json");
const BACKUP_DIR = process.env.K365_BACKUP_DIR
  ? path.resolve(process.env.K365_BACKUP_DIR)
  : path.join(ROOT, "backups");
const MAX_BACKUPS = Math.max(1, Number(process.env.K365_MAX_BACKUPS || 10));

const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || "demo-session-secret";
const STAMP_SECRET = process.env.STAMP_HMAC_SECRET || "dev-stamp-secret-change-in-render";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@kazanlak365.bg").toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Kazanlak365!";
const ANDROID_PACKAGE = "bg.kazanlak365.guide";
// SHA-256 of the persistent APK signing certificate; override (comma-separated) if the keystore is rotated.
const ANDROID_CERT_SHA256 = (process.env.ANDROID_CERT_SHA256 ||
  "3B:DC:1F:01:E9:7B:97:79:4E:25:ED:B4:7D:07:F0:4C:84:AE:24:A6:D4:A0:D1:4E:F1:F5:20:EF:80:E1:4E:0D")
  .split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);

const auth = createAuthHelpers({ sessionSecret: SESSION_SECRET, stampSecret: STAMP_SECRET });
const releaseService = createReleaseService();
const storeAdapter = createStoreAdapter({
  dataFile: DATA_FILE,
  backupDir: BACKUP_DIR,
  maxBackups: MAX_BACKUPS,
  initialData: INITIAL_DATA,
});
let STORE = storeAdapter.load();

const SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), geolocation=(self), microphone=()",
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "application/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const RATE_BUCKETS = new Map();

function getClientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket.remoteAddress || "local";
}

function checkRateLimit(ip, bucket, maxCount, windowMs) {
  const now = Date.now();
  if (RATE_BUCKETS.size > 2000) {
    for (const [k, v] of RATE_BUCKETS.entries()) {
      if (now > v.resetAt) RATE_BUCKETS.delete(k);
    }
  }
  const key = `${bucket}:${ip}`;
  const entry = RATE_BUCKETS.get(key);
  if (!entry || now > entry.resetAt) {
    RATE_BUCKETS.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxCount) return false;
  entry.count += 1;
  return true;
}

function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const USED_NONCES = new Map();

function signChallenge(slug, ip) {
  const nonce = crypto.randomBytes(12).toString("base64url");
  const exp = Date.now() + 90 * 1000;
  const payload = Buffer.from(
    JSON.stringify({ s: String(slug || ""), ip: String(ip || ""), n: nonce, exp }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", `${SESSION_SECRET}:challenge`)
    .update(payload)
    .digest("base64url");
  return { challenge: `${payload}.${sig}`, exp };
}

function consumeChallenge(token, expectedSlug, ip) {
  const parts = String(token || "").split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", `${SESSION_SECRET}:challenge`)
    .update(payload)
    .digest("base64url");
  if (!timingSafeStringEqual(sig, expectedSig)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const now = Date.now();
    if (
      !data ||
      data.s !== expectedSlug ||
      data.ip !== ip ||
      !data.n ||
      !Number.isFinite(data.exp) ||
      now > data.exp
    ) {
      return false;
    }
    if (USED_NONCES.size > 2000) {
      for (const [k, expAt] of USED_NONCES.entries()) {
        if (now > expAt) USED_NONCES.delete(k);
      }
    }
    if (USED_NONCES.has(data.n)) return false;
    USED_NONCES.set(data.n, data.exp);
    return true;
  } catch {
    return false;
  }
}

function maxAllowedMeters(slug) {
  return ["buzovgrad-megalith", "koprinka-dam", "shipka-freedom-monument", "tyulbeto-park"].includes(slug)
    ? 1200
    : 500;
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let done = false;
    req.on("data", (chunk) => {
      if (done) return;
      total += chunk.length;
      if (total > maxBytes) {
        done = true;
        const err = new Error("Body too large");
        err.statusCode = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on("error", (err) => {
      if (!done) {
        done = true;
        reject(err);
      }
    });
    req.on("end", () => {
      if (done) return;
      done = true;
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error("Invalid JSON");
        err.statusCode = 400;
        reject(err);
      }
    });
  });
}

function sendJson(req, res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...SECURITY_HEADERS,
    ...getCorsHeaders(req),
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function serveStaticFile(req, res, baseDir, relPath, cacheControl, extraHeaders = {}) {
  const filePath = path.resolve(baseDir, relPath);
  if (filePath !== baseDir && !filePath.startsWith(baseDir + path.sep)) {
    res.writeHead(403, { ...SECURITY_HEADERS, ...getCorsHeaders(req) });
    res.end("Forbidden");
    return true;
  }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": mime,
      "Cache-Control": cacheControl,
      ...SECURITY_HEADERS,
      ...getCorsHeaders(req),
      ...extraHeaders,
    });
    if (req.method === "HEAD") {
      res.end();
      return true;
    }
    fs.createReadStream(filePath).pipe(res);
    return true;
  }
  res.writeHead(404, { ...SECURITY_HEADERS, ...getCorsHeaders(req) });
  res.end("Not found");
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname;

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        ...SECURITY_HEADERS,
        ...getCorsHeaders(req),
      });
      res.end();
      return;
    }

    if (pathname === "/icon.svg" && (req.method === "GET" || req.method === "HEAD")) {
      const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="#FAF7F2"/><circle cx="16" cy="16" r="13.5" stroke="#C69214" stroke-width="1.2" stroke-dasharray="2.5 2"/><path d="M16 7.5C19.2 10 21 12.8 21 15.6C21 18.7 18.8 20.8 16 20.8C13.2 20.8 11 18.7 11 15.6C11 12.8 12.8 10 16 7.5Z" fill="#B31B2C"/><path d="M16 10.6C17.8 12.2 18.6 14 18 15.8C17.5 17.2 16.5 17.8 16 17.8C15.5 17.8 14.5 17.2 14 15.8C13.4 14 14.2 12.2 16 10.6Z" fill="#FCEAEC" opacity="0.55"/><path d="M16 20.8V25.5" stroke="#2B6249" stroke-width="1.8" stroke-linecap="round"/><path d="M16 23.2C18 22 19.8 22.3 20.5 23.8C19 24.7 17.4 24.4 16 23.2Z" fill="#2B6249"/><path d="M16 23.2C14 22 12.2 22.3 11.5 23.8C13 24.7 14.6 24.4 16 23.2Z" fill="#2B6249"/></svg>`;
      res.writeHead(200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=604800",
        ...SECURITY_HEADERS,
        ...getCorsHeaders(req),
      });
      res.end(req.method === "HEAD" ? undefined : iconSvg);
      return;
    }

    if (pathname === "/manifest.json" && (req.method === "GET" || req.method === "HEAD")) {
      const manifest = JSON.stringify({
        name: "Казанлък 365",
        short_name: "Казанлък 365",
        description: "Туристически пътеводител, 2 маршрута и дигитален QR паспорт за Община Казанлък.",
        start_url: "/",
        display: "standalone",
        background_color: "#FAF7F2",
        theme_color: "#B31B2C",
        icons: [
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/images/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/images/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/images/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
        ],
      });
      res.writeHead(200, {
        "Content-Type": "application/manifest+json; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        ...SECURITY_HEADERS,
        ...getCorsHeaders(req),
      });
      res.end(req.method === "HEAD" ? undefined : manifest);
      return;
    }

    if (pathname === "/sw.js" && (req.method === "GET" || req.method === "HEAD")) {
      serveStaticFile(req, res, WEB_DIR, "sw.js", "no-cache", { "Service-Worker-Allowed": "/" });
      return;
    }

    if (pathname.startsWith("/web/")) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { ...SECURITY_HEADERS, ...getCorsHeaders(req) });
        res.end("Method not allowed");
        return;
      }
      const safeRel = pathname.replace(/^\/web\/+/, "");
      serveStaticFile(req, res, WEB_DIR, safeRel, "public, max-age=300");
      return;
    }

    if (
      pathname.startsWith("/images/") ||
      pathname.startsWith("/photos/") ||
      pathname.startsWith("/vendor/") ||
      pathname.startsWith("/badges/")
    ) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { ...SECURITY_HEADERS, ...getCorsHeaders(req) });
        res.end("Method not allowed");
        return;
      }
      const safeRel = pathname.replace(/^\/+/, "");
      serveStaticFile(req, res, PUBLIC_DIR, safeRel, "public, max-age=604800, immutable");
      return;
    }

    const store = STORE;

    if (pathname === "/api/health" && (req.method === "GET" || req.method === "HEAD")) {
      const payload = {
        ok: true,
        mode: "standalone-demo",
        serverVersion: APP_VERSION,
        region: "Kazanlak Municipality",
        counts: {
          landmarks: store.places.filter((p) => p.kind === "landmark").length,
          events: store.places.filter((p) => p.kind === "event").length,
          producers: store.places.filter((p) => p.kind === "producer").length,
          routes: store.routes.length,
        },
      };
      if (req.method === "HEAD") {
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          ...SECURITY_HEADERS,
          ...getCorsHeaders(req),
        });
        res.end();
        return;
      }
      return sendJson(req, res, 200, payload);
    }

    if (pathname === "/api/demo/state" && req.method === "GET") {
      const dl = store.settings?.demoLocation || {};
      const passport = auth.parsePassportCookie(req);
      return sendJson(req, res, 200, {
        serverVersion: APP_VERSION,
        places: store.places.map(sanitizePlace),
        routes: store.routes,
        adminAuthenticated: Boolean(auth.parseSession(req)),
        passport,
        passportToken: passport.length ? auth.signPassportCookie(passport) : "",
        strictGpsMode: Boolean(store.settings?.strictGpsMode),
        demoLocation: {
          enabled: Boolean(dl.enabled),
          label: String(dl.label || ""),
          radiusM: Number(dl.radiusM || 300),
        },
      });
    }

    if (pathname === "/api/passport/reset" && req.method === "POST") {
      return sendJson(
        req,
        res,
        200,
        { ok: true, passport: [], passportToken: "" },
        {
          "Set-Cookie": auth.buildPassportSetCookie(req, [], true),
          "X-K365-Passport": "",
        }
      );
    }

    if (pathname === "/api/stamps/challenge" && req.method === "POST") {
      if (!checkRateLimit(getClientIp(req), "chg", 60, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: "Too many challenge requests" });
      }
      const body = await readJsonBody(req);
      const place = store.places.find((p) => p.slug === body.slug);
      if (!place || !place.stamp) return sendJson(req, res, 404, { error: "Stamp not found" });
      return sendJson(req, res, 200, signChallenge(place.slug, getClientIp(req)));
    }

    if (pathname === "/api/stamps/verify" && req.method === "POST") {
      const clientIp = getClientIp(req);
      if (!checkRateLimit(clientIp, "stamp", 30, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, {
          valid: false,
          reason: "rate_limited",
          error: "Too many verification attempts",
        });
      }
      const body = await readJsonBody(req);
      const place = store.places.find((p) => p.slug === body.slug);
      if (!place || !place.stamp) {
        return sendJson(req, res, 404, { valid: false, reason: "not_found", error: "Stamp not found" });
      }
      if (!auth.verifyStampToken(place.stamp.code, place.stamp.secret, body.token)) {
        return sendJson(req, res, 400, { valid: false, reason: "invalid_token", error: "Invalid QR token" });
      }

      const strictMode = Boolean(store.settings?.strictGpsMode);
      const isAdminTest = Boolean(body.adminTest && auth.parseSession(req));
      if (strictMode && !isAdminTest && !consumeChallenge(body.challenge, place.slug, clientIp)) {
        return sendJson(req, res, 403, {
          valid: false,
          reason: "challenge_invalid",
          error: "Verification challenge missing, expired, or already used",
        });
      }

      const dl = store.settings?.demoLocation || {};
      const demoLocActive = Boolean(
        dl.enabled && Number.isFinite(Number(dl.lat)) && Number.isFinite(Number(dl.lng))
      );
      const targetLat = demoLocActive ? Number(dl.lat) : place.lat;
      const targetLng = demoLocActive ? Number(dl.lng) : place.lng;
      const limitM = demoLocActive
        ? Math.max(50, Math.min(2000, Number(dl.radiusM) || 300))
        : maxAllowedMeters(place.slug);

      const latNum = Number(body.lat);
      const lngNum = Number(body.lng);
      const accNum = body.accuracy != null ? Number(body.accuracy) : null;
      const hasCoords =
        body.lat != null &&
        body.lng != null &&
        Number.isFinite(latNum) &&
        Number.isFinite(lngNum) &&
        !(latNum === 0 && lngNum === 0) &&
        Math.abs(latNum) <= 90 &&
        Math.abs(lngNum) <= 180;

      if (hasCoords && accNum !== null && (!Number.isFinite(accNum) || accNum > 500)) {
        if (strictMode && !isAdminTest) {
          return sendJson(req, res, 403, {
            valid: false,
            reason: "accuracy_too_low",
            accuracy: Math.round(accNum),
            error: "GPS signal accuracy too weak (enable precise location)",
          });
        }
      }

      const distanceM = hasCoords ? Math.round(distanceMeters(latNum, lngNum, targetLat, targetLng)) : null;
      const gpsVerified = distanceM !== null && distanceM <= limitM;

      if (strictMode && !gpsVerified && !isAdminTest) {
        return sendJson(req, res, 403, {
          valid: false,
          reason: distanceM !== null ? "too_far" : "gps_required",
          distanceM,
          maxMeters: limitM,
          demoLocationActive: demoLocActive,
          demoLabel: demoLocActive ? String(dl.label || "") : "",
          error:
            distanceM !== null
              ? "Visitor is outside allowed site radius"
              : "On-site GPS verification required",
        });
      }

      const current = auth.parsePassportCookie(req);
      if (strictMode && !isAdminTest && !demoLocActive && current.length > 0 && hasCoords) {
        const last = current[0];
        const prevPlace = store.places.find((p) => p.slug === last.slug);
        const prevMs = Date.parse(last.at || "");
        if (prevPlace && prevPlace.slug !== place.slug && Number.isFinite(prevMs)) {
          const dtSec = Math.max(1, (Date.now() - prevMs) / 1000);
          const distBetween = distanceMeters(prevPlace.lat, prevPlace.lng, place.lat, place.lng);
          const speedMps = distBetween / dtSec;
          if (distBetween > 800 && speedMps > 50) {
            return sendJson(req, res, 403, {
              valid: false,
              reason: "impossible_travel",
              error: "Impossible travel speed between consecutive check-ins",
            });
          }
        }
      }

      const existingIdx = current.findIndex((s) => s.code === place.stamp.code);
      let nextStamps = current.slice();
      if (existingIdx === -1) {
        nextStamps = [
          {
            code: place.stamp.code,
            slug: place.slug,
            at: new Date().toISOString(),
            gps: gpsVerified,
          },
          ...nextStamps,
        ].slice(0, 40);
        place.stamp.scanCount += 1;
        storeAdapter.save(store, { backup: true, reason: "stamp" });
      } else if (gpsVerified && !nextStamps[existingIdx].gps) {
        nextStamps[existingIdx] = { ...nextStamps[existingIdx], gps: true };
      }

      const passportToken = auth.signPassportCookie(nextStamps);
      return sendJson(
        req,
        res,
        200,
        {
          valid: true,
          already: existingIdx !== -1,
          gpsVerified,
          distanceM,
          demoLocationActive: demoLocActive,
          passport: nextStamps,
          passportToken,
          stamp: {
            code: place.stamp.code,
            placeSlug: place.slug,
            titleBg: place.stamp.titleBg,
            titleEn: place.stamp.titleEn,
            group: place.stamp.group,
          },
        },
        {
          "Set-Cookie": auth.buildPassportSetCookie(req, nextStamps),
          "X-K365-Passport": passportToken,
        }
      );
    }

    if (pathname === "/api/visit-requests" && req.method === "POST") {
      if (!checkRateLimit(getClientIp(req), "vr", 15, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: "Too many requests. Please try again later." });
      }
      const b = await readJsonBody(req);
      const place = store.places.find((p) => p.slug === b.placeSlug);
      if (!place) return sendJson(req, res, 404, { error: "Place not found" });
      const visitorName = String(b.visitorName || "").trim();
      const contact = String(b.contact || "").trim();
      const preferredDate = String(b.preferredDate || "").trim();
      if (!visitorName || !contact || !preferredDate) {
        return sendJson(req, res, 400, { error: "Name, contact, and preferred date are required" });
      }
      const entry = {
        id: `vr_${Date.now()}`,
        placeSlug: place.slug,
        placeName: place.nameBg,
        visitorName: visitorName.slice(0, 120),
        contact: contact.slice(0, 120),
        preferredDate: preferredDate.slice(0, 30),
        groupSize: Math.max(1, Math.min(200, Number(b.groupSize) || 1)),
        note: String(b.note || "").trim().slice(0, 400),
        createdAt: new Date().toISOString(),
      };
      store.visitRequests = [entry, ...(store.visitRequests || [])].slice(0, 500);
      storeAdapter.save(store, { backup: true, reason: "visit-req" });
      return sendJson(req, res, 201, { ok: true, request: entry });
    }

    if (pathname === "/api/admin/visit-requests" && req.method === "GET") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      return sendJson(req, res, 200, { items: store.visitRequests || [] });
    }

    if (pathname === "/api/admin/login" && req.method === "POST") {
      if (!checkRateLimit(getClientIp(req), "login", 10, 15 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: "Too many login attempts. Please try again later." });
      }
      const body = await readJsonBody(req);
      if (
        String(body.email || "").toLowerCase() === ADMIN_EMAIL &&
        timingSafeStringEqual(body.password, ADMIN_PASSWORD)
      ) {
        const token = auth.signSession(ADMIN_EMAIL);
        return sendJson(
          req,
          res,
          200,
          { ok: true, adminToken: token },
          { "Set-Cookie": auth.buildAdminSetCookie(req, token) }
        );
      }
      return sendJson(req, res, 401, { error: "Invalid credentials" });
    }

    if (pathname === "/api/admin/logout" && req.method === "POST") {
      return sendJson(
        req,
        res,
        200,
        { ok: true },
        { "Set-Cookie": auth.buildAdminSetCookie(req, "", true) }
      );
    }

    if (pathname === "/api/admin/settings" && req.method === "POST") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      const b = await readJsonBody(req);
      const nextSettings = { ...(store.settings || {}) };
      if (b.strictGpsMode !== undefined) {
        nextSettings.strictGpsMode = Boolean(b.strictGpsMode);
      }
      if (b.demoLocation && typeof b.demoLocation === "object") {
        const dl = b.demoLocation;
        const lat = dl.lat !== "" && dl.lat != null ? Number(dl.lat) : null;
        const lng = dl.lng !== "" && dl.lng != null ? Number(dl.lng) : null;
        const enabled = Boolean(dl.enabled && Number.isFinite(lat) && Number.isFinite(lng));
        nextSettings.demoLocation = {
          enabled,
          lat: Number.isFinite(lat) ? lat : null,
          lng: Number.isFinite(lng) ? lng : null,
          radiusM: Math.max(50, Math.min(2000, Number(dl.radiusM) || 300)),
          label: String(dl.label || "").trim().slice(0, 80),
        };
      }
      store.settings = nextSettings;
      storeAdapter.save(store, { backup: true, reason: "settings" });
      return sendJson(req, res, 200, { ok: true, settings: store.settings });
    }

    if (pathname === "/api/admin/backup/status" && req.method === "GET") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      const backups = storeAdapter.listBackups();
      return sendJson(req, res, 200, {
        schemaVersion: storeAdapter.SCHEMA_VERSION,
        updatedAt: store.updatedAt || null,
        maxBackups: MAX_BACKUPS,
        backupCount: backups.length,
        backups,
      });
    }

    if (pathname === "/api/admin/backup/export" && req.method === "GET") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      const payload = storeAdapter.buildExportPayload(store);
      const dateStr = new Date().toISOString().slice(0, 10);
      return sendJson(req, res, 200, payload, {
        "Content-Disposition": `attachment; filename="kazanlak-365-backup-${dateStr}.json"`,
      });
    }

    if (pathname === "/api/admin/backup/restore" && req.method === "POST") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      const body = await readJsonBody(req, 4 * 1024 * 1024);
      const result = storeAdapter.restoreFromPayload(body);
      if (!result.ok) {
        return sendJson(req, res, 400, {
          error: (result.errors && result.errors[0]) || "Invalid backup payload",
          errors: result.errors || [],
        });
      }
      STORE = result.store;
      return sendJson(req, res, 200, {
        ok: true,
        placesCount: STORE.places.length,
        routesCount: STORE.routes.length,
        preRestoreBackup: result.preRestoreBackup || null,
      });
    }

    if (pathname === "/api/admin/places/restore" && req.method === "POST") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      const currentSlugs = new Set(store.places.map((p) => p.slug));
      for (const ref of INITIAL_DATA.places) {
        if (!currentSlugs.has(ref.slug)) {
          store.places.push(structuredClone(ref));
        }
      }
      store.deletedSlugs = [];
      storeAdapter.save(store, { backup: true, reason: "restore-places" });
      return sendJson(req, res, 200, { ok: true, count: store.places.length });
    }

    if (pathname === "/api/admin/qr" && req.method === "GET") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      const items = store.places
        .filter((p) => p.stamp)
        .map((p) => {
          const token = auth.createStampToken(p.stamp.code, p.stamp.secret);
          return {
            placeId: p.id,
            slug: p.slug,
            nameBg: p.nameBg,
            nameEn: p.nameEn,
            addressBg: p.addressBg,
            badgeUrl: sanitizePlace(p).badgeUrl,
            code: p.stamp.code,
            titleBg: p.stamp.titleBg,
            scanCount: p.stamp.scanCount,
            scanPath: `/passport?checkin=${encodeURIComponent(p.slug)}&t=${encodeURIComponent(token)}`,
          };
        });
      return sendJson(req, res, 200, {
        items,
        deletedCount: (store.deletedSlugs || []).length,
        settings: store.settings || {
          strictGpsMode: DEFAULT_STRICT_GPS,
          demoLocation: { enabled: false, lat: null, lng: null, radiusM: 300, label: "" },
        },
      });
    }

    if (pathname === "/api/admin/places" && req.method === "POST") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      const b = await readJsonBody(req);
      const lat = Number(b.lat);
      const lng = Number(b.lng);
      if (!isInsideKazanlak(lat, lng)) {
        return sendJson(req, res, 400, {
          error: `Coordinates must be inside Kazanlak Municipality (${BOUNDS.south}..${BOUNDS.north} N, ${BOUNDS.west}..${BOUNDS.east} E).`,
        });
      }
      const nameBg = String(b.nameBg || "").trim().slice(0, 140);
      const nameEn = String(b.nameEn || "").trim().slice(0, 140);
      if (!nameBg || !nameEn) {
        return sendJson(req, res, 400, { error: "Name (BG & EN) is required" });
      }
      const rawSlug = String(b.slug || nameEn || nameBg)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const slug = rawSlug || `place-${Date.now().toString(36)}`;
      if (store.places.some((p) => p.slug === slug)) {
        return sendJson(req, res, 400, { error: "Unique slug is required" });
      }
      const kind = ["landmark", "event", "producer"].includes(b.kind) ? b.kind : "landmark";
      const bestTimeBg = String(b.bestTimeBg || "").trim().slice(0, 200) || "Целогодишно";
      const bestTimeEn = String(b.bestTimeEn || "").trim().slice(0, 200) || "Year-round";
      const addressBg = String(b.addressBg || "").trim().slice(0, 180) || "Община Казанлък";
      const addressEn = String(b.addressEn || "").trim().slice(0, 180) || "Kazanlak Municipality";
      const shortDescBg = String(b.shortDescBg || "").trim().slice(0, 260) || nameBg;
      const shortDescEn = String(b.shortDescEn || "").trim().slice(0, 260) || nameEn;
      const workingHoursBg = String(b.workingHoursBg || "").trim().slice(0, 120) || "09:00 – 17:30";
      const workingHoursEn = String(b.workingHoursEn || "").trim().slice(0, 120) || "09:00 – 17:30";
      const phone = String(b.phone || "").trim().slice(0, 60) || undefined;
      const customImg = String(b.imageUrl || "").trim();
      const safeImg =
        customImg &&
        (customImg.startsWith("/photos/") || customImg.startsWith("/images/") || customImg.startsWith("https://"))
          ? customImg
          : "";
      const fallbackSvg =
        kind === "producer"
          ? "/images/cover-producer.svg"
          : kind === "event"
          ? "/images/cover-event.svg"
          : "/images/cover-museum.svg";
      const code = `KZ-${slug.slice(0, 6).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
      const newPlace = {
        id: `p_${Date.now()}`,
        slug,
        kind,
        nameBg,
        nameEn,
        shortDescBg,
        shortDescEn,
        fullDescBg: shortDescBg,
        fullDescEn: shortDescEn,
        bestTimeBg,
        bestTimeEn,
        bestSeasons: ["year_round"],
        eventDateRangeBg: null,
        eventDateRangeEn: null,
        lat,
        lng,
        addressBg,
        addressEn,
        workingHoursBg,
        workingHoursEn,
        ...(phone ? { phone } : {}),
        thumbUrl: safeImg || fallbackSvg,
        imageUrl: safeImg || fallbackSvg,
        fallbackImage: fallbackSvg,
        stamp: {
          code,
          secret: crypto.randomBytes(12).toString("hex"),
          titleBg: nameBg,
          titleEn: nameEn,
          group: kind === "producer" ? "producers" : kind === "event" ? "events" : "culture",
          scanCount: 0,
        },
      };
      store.deletedSlugs = (store.deletedSlugs || []).filter((s) => s !== slug);
      store.places.push(newPlace);
      storeAdapter.save(store, { backup: true, reason: "create-place" });
      return sendJson(req, res, 201, { place: sanitizePlace(newPlace) });
    }

    if (pathname.startsWith("/api/admin/places/") && req.method === "PUT") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      let id;
      try {
        id = decodeURIComponent(pathname.replace("/api/admin/places/", ""));
      } catch {
        return sendJson(req, res, 400, { error: "Invalid place ID encoding" });
      }
      const target = store.places.find((p) => p.id === id);
      if (!target) {
        return sendJson(req, res, 404, { error: "Place not found" });
      }
      const b = await readJsonBody(req);
      if (b.lat !== undefined || b.lng !== undefined) {
        const nextLat = b.lat !== undefined ? Number(b.lat) : target.lat;
        const nextLng = b.lng !== undefined ? Number(b.lng) : target.lng;
        if (!isInsideKazanlak(nextLat, nextLng)) {
          return sendJson(req, res, 400, {
            error: `Coordinates must be inside Kazanlak Municipality (${BOUNDS.south}..${BOUNDS.north} N, ${BOUNDS.west}..${BOUNDS.east} E).`,
          });
        }
        target.lat = nextLat;
        target.lng = nextLng;
      }
      if (b.kind !== undefined && ["landmark", "event", "producer"].includes(b.kind)) {
        target.kind = b.kind;
        if (target.stamp) {
          target.stamp.group =
            b.kind === "producer" ? "producers" : b.kind === "event" ? "events" : "culture";
        }
      }
      const strLimits = [
        ["nameBg", 140],
        ["nameEn", 140],
        ["addressBg", 180],
        ["addressEn", 180],
        ["shortDescBg", 260],
        ["shortDescEn", 260],
        ["fullDescBg", 1200],
        ["fullDescEn", 1200],
        ["workingHoursBg", 120],
        ["workingHoursEn", 120],
        ["bestTimeBg", 200],
        ["bestTimeEn", 200],
      ];
      for (const [key, limit] of strLimits) {
        if (b[key] !== undefined) {
          const val = String(b[key] || "").trim().slice(0, limit);
          if (val || !["nameBg", "nameEn"].includes(key)) {
            target[key] = val;
          }
        }
      }
      if (b.phone !== undefined) {
        const ph = String(b.phone || "").trim().slice(0, 60);
        if (ph) target.phone = ph;
        else delete target.phone;
      }
      if (b.email !== undefined) {
        const em = String(b.email || "").trim().slice(0, 120);
        if (em) target.email = em;
        else delete target.email;
      }
      if (b.imageUrl !== undefined) {
        const img = String(b.imageUrl || "").trim();
        if (img && (img.startsWith("/photos/") || img.startsWith("/images/") || img.startsWith("https://"))) {
          target.imageUrl = img;
          target.thumbUrl = img;
        }
      }
      if (target.stamp) {
        target.stamp.titleBg = target.nameBg;
        target.stamp.titleEn = target.nameEn;
      }
      storeAdapter.save(store, { backup: true, reason: "update-place" });
      return sendJson(req, res, 200, { ok: true, place: sanitizePlace(target) });
    }

    if (pathname.startsWith("/api/admin/places/") && req.method === "DELETE") {
      if (!auth.parseSession(req)) return sendJson(req, res, 401, { error: "Unauthorized" });
      let id;
      try {
        id = decodeURIComponent(pathname.replace("/api/admin/places/", ""));
      } catch {
        return sendJson(req, res, 400, { error: "Invalid place ID encoding" });
      }
      const target = store.places.find((p) => p.id === id);
      if (!target) {
        return sendJson(req, res, 404, { error: "Place not found" });
      }
      store.places = store.places.filter((p) => p.id !== id);
      if (INITIAL_DATA.places.some((p) => p.slug === target.slug)) {
        const set = new Set(store.deletedSlugs || []);
        set.add(target.slug);
        store.deletedSlugs = Array.from(set);
      }
      storeAdapter.save(store, { backup: true, reason: "delete-place" });
      return sendJson(req, res, 200, { ok: true, deletedSlug: target.slug });
    }

    if (pathname === "/api/releases/latest" && (req.method === "GET" || req.method === "HEAD")) {
      const snapshot = await releaseService.getLatestSnapshot();
      if (req.method === "HEAD") {
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          ...SECURITY_HEADERS,
          ...getCorsHeaders(req),
        });
        res.end();
        return;
      }
      return sendJson(req, res, 200, snapshot);
    }

    const updMatch = pathname.match(/^\/api\/releases\/tauri-update\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (updMatch && req.method === "GET") {
      const [, rawTarget, rawArch, rawVer] = updMatch;
      const result = await releaseService.resolveTauriUpdate(
        decodeURIComponent(rawTarget),
        decodeURIComponent(rawArch),
        decodeURIComponent(rawVer)
      );
      if (result.status === 204 || !result.body) {
        res.writeHead(204, {
          "Cache-Control": "no-store",
          ...SECURITY_HEADERS,
          ...getCorsHeaders(req),
        });
        res.end();
        return;
      }
      return sendJson(req, res, 200, result.body);
    }

    if (pathname.startsWith("/api/")) {
      return sendJson(req, res, 404, { error: "Not found" });
    }

    if (pathname === "/.well-known/assetlinks.json" && (req.method === "GET" || req.method === "HEAD")) {
      const links = [{
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: ANDROID_CERT_SHA256 },
      }];
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        ...SECURITY_HEADERS,
        "Access-Control-Allow-Origin": "*",
      });
      res.end(req.method === "HEAD" ? undefined : JSON.stringify(links));
      return;
    }

    if (
      (pathname === "/download" || pathname === "/download/" || pathname === "/download/ios") &&
      (req.method === "GET" || req.method === "HEAD")
    ) {
      const snapshot = await releaseService.getLatestSnapshot();
      const langParam = reqUrl.searchParams.get("lang");
      const lang = langParam === "en" ? "en" : "bg";
      const focusOs = pathname === "/download/ios" ? "ios" : (reqUrl.searchParams.get("os") || "");
      const pending = reqUrl.searchParams.get("pending") === "1";
      const dlHtml = renderDownloadPageHtml({
        snapshot,
        lang,
        userAgent: req.headers["user-agent"] || "",
        focusOs,
        pending,
      });
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        ...SECURITY_HEADERS,
        ...getCorsHeaders(req),
      });
      res.end(req.method === "HEAD" ? undefined : dlHtml);
      return;
    }

    const dlMatch = pathname.match(/^\/download\/(windows|android|macos|linux)$/);
    if (dlMatch && (req.method === "GET" || req.method === "HEAD")) {
      const osName = dlMatch[1];
      const format = reqUrl.searchParams.get("format") || "";
      const targetUrl = await releaseService.resolveDownloadUrl(osName, format);
      const locationUrl = targetUrl || `/download?os=${encodeURIComponent(osName)}&pending=1`;
      res.writeHead(302, {
        Location: locationUrl,
        "Cache-Control": "no-store",
        ...SECURITY_HEADERS,
        ...getCorsHeaders(req),
      });
      res.end();
      return;
    }

    const dl = store.settings?.demoLocation || {};
    const initialState = {
      serverVersion: APP_VERSION,
      places: store.places.map(sanitizePlace),
      routes: store.routes,
      adminAuthenticated: Boolean(auth.parseSession(req)),
      passport: auth.parsePassportCookie(req),
      strictGpsMode: Boolean(store.settings?.strictGpsMode),
      demoLocation: {
        enabled: Boolean(dl.enabled),
        label: String(dl.label || ""),
        radiusM: Number(dl.radiusM || 300),
      },
    };
    const safeJson = JSON.stringify(initialState).replace(/</g, "\\u003c");
    const appHtmlTemplate = fs.readFileSync(INDEX_HTML_PATH, "utf8");
    const html = appHtmlTemplate.replace(
      "<!--INITIAL_STATE-->",
      `<script>window.__INITIAL_STATE__=${safeJson};</script>`
    );
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ...SECURITY_HEADERS,
      ...getCorsHeaders(req),
    });
    res.end(req.method === "HEAD" ? undefined : html);
  } catch (err) {
    const status = err && Number.isInteger(err.statusCode) ? err.statusCode : 500;
    if (status === 500) console.error(err);
    sendJson(req, res, status, { error: status === 500 ? "Internal server error" : err.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Kazanlak 365 server running at http://${HOST}:${PORT}`);
});
