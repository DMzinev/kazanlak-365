import crypto from "node:crypto";

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://kazanlak-365.onrender.com",
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "capacitor://localhost",
]);

const LOCALHOST_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

export function getAllowedOrigin(req) {
  const origin = String(req?.headers?.origin || "").trim();
  if (!origin) return null;
  if (DEFAULT_ALLOWED_ORIGINS.has(origin) || LOCALHOST_ORIGIN_RE.test(origin)) {
    return origin;
  }
  const extra = String(process.env.EXTRA_CORS_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (extra.includes(origin)) return origin;
  return null;
}

export function getCorsHeaders(req) {
  const origin = getAllowedOrigin(req);
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-K365-Passport",
    "Access-Control-Expose-Headers": "X-K365-Passport, Content-Disposition",
    "Access-Control-Allow-Credentials": "true",
    "Vary": "Origin",
  };
}

export function timingSafeStringEqual(aStr, bStr) {
  const a = Buffer.from(String(aStr || ""), "utf8");
  const b = Buffer.from(String(bStr || ""), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAuthHelpers({ sessionSecret, stampSecret }) {
  function createStampToken(code, secret) {
    return crypto
      .createHmac("sha256", `${stampSecret}:${secret}`)
      .update(code)
      .digest("base64url")
      .slice(0, 22);
  }

  function verifyStampToken(code, secret, provided) {
    if (!provided || provided.length < 10) return false;
    const expected = createStampToken(code, secret);
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(String(provided).trim(), "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  function signSession(email) {
    const payload = Buffer.from(
      JSON.stringify({ email, exp: Date.now() + 7 * 86400 * 1000 }),
      "utf8"
    ).toString("base64url");
    const sig = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
    return `${payload}.${sig}`;
  }

  function verifySessionToken(rawToken) {
    if (!rawToken) return null;
    const parts = String(rawToken).trim().split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;
    const expected = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
    if (!timingSafeStringEqual(sig, expected)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
      return parsed && parsed.exp > Date.now() ? parsed : null;
    } catch {
      return null;
    }
  }

  function parseSession(req) {
    const authHeader = String(req?.headers?.authorization || "").trim();
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const bearerToken = authHeader.slice(7).trim();
      const parsedBearer = verifySessionToken(bearerToken);
      if (parsedBearer) return parsedBearer;
    }
    const cookieHeader = String(req?.headers?.cookie || "");
    const match = cookieHeader.match(/k365_demo_admin=([^;]+)/);
    if (!match) return null;
    return verifySessionToken(match[1]);
  }

  function signPassportCookie(stamps) {
    const compact = (Array.isArray(stamps) ? stamps : []).slice(0, 40).map((s) => ({
      code: String(s.code || ""),
      slug: String(s.slug || ""),
      at: String(s.at || ""),
      gps: Boolean(s.gps),
    }));
    const payload = Buffer.from(JSON.stringify(compact), "utf8").toString("base64url");
    const sig = crypto
      .createHmac("sha256", `${sessionSecret}:passport`)
      .update(payload)
      .digest("base64url");
    return `${payload}.${sig}`;
  }

  function verifyPassportToken(rawToken) {
    if (!rawToken) return null;
    const parts = String(rawToken).trim().split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac("sha256", `${sessionSecret}:passport`)
      .update(payload)
      .digest("base64url");
    if (!timingSafeStringEqual(sig, expected)) return null;
    try {
      const arr = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
      return Array.isArray(arr) ? arr.filter((x) => x && typeof x.code === "string") : [];
    } catch {
      return null;
    }
  }

  function parsePassportCookie(req) {
    const hdr = String(req?.headers?.["x-k365-passport"] || "").trim();
    if (hdr) {
      const parsedHdr = verifyPassportToken(hdr);
      if (parsedHdr !== null) return parsedHdr;
    }
    const cookieHeader = String(req?.headers?.cookie || "");
    const match = cookieHeader.match(/k365_passport=([^;]+)/);
    if (!match) return [];
    const parsedCookie = verifyPassportToken(match[1]);
    return parsedCookie !== null ? parsedCookie : [];
  }

  function buildPassportSetCookie(req, stamps, clear = false) {
    const isHttps = String(req?.headers?.["x-forwarded-proto"] || "").includes("https");
    const sec = isHttps ? "; Secure" : "";
    if (clear) {
      return `k365_passport=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${sec}`;
    }
    return `k365_passport=${signPassportCookie(stamps)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=31536000${sec}`;
  }

  function buildAdminSetCookie(req, token, clear = false) {
    const isHttps = String(req?.headers?.["x-forwarded-proto"] || "").includes("https");
    const sec = isHttps ? "; Secure" : "";
    if (clear) {
      return `k365_demo_admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${sec}`;
    }
    return `k365_demo_admin=${token}; HttpOnly; Path=/; SameSite=Lax${sec}`;
  }

  return {
    createStampToken,
    verifyStampToken,
    signSession,
    parseSession,
    signPassportCookie,
    parsePassportCookie,
    buildPassportSetCookie,
    buildAdminSetCookie,
  };
}
