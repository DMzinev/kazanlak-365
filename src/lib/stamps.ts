import crypto from "node:crypto";

const FALLBACK_STAMP_SECRET = "dev-stamp-secret-change-in-render";

function getStampSecret(): string {
  return process.env.STAMP_HMAC_SECRET || FALLBACK_STAMP_SECRET;
}

/**
 * Creates a deterministic, URL-safe HMAC token for a specific stamp code + secret.
 * Rotating `tokenSecret` on the Stamp row immediately invalidates old QR plaques.
 */
export function createStampToken(stampCode: string, tokenSecret: string): string {
  const hmac = crypto
    .createHmac("sha256", `${getStampSecret()}:${tokenSecret}`)
    .update(stampCode)
    .digest("base64url");
  return hmac.slice(0, 22);
}

/**
 * Constant-time verification of a QR token against a stamp's code & tokenSecret.
 */
export function verifyStampToken(
  stampCode: string,
  tokenSecret: string,
  providedToken: string
): boolean {
  if (!providedToken || providedToken.length < 10) {
    return false;
  }
  const expected = createStampToken(stampCode, tokenSecret);
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedToken.trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function buildStampUrl(origin: string, slug: string, token: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}/places/${encodeURIComponent(slug)}?stamp=${encodeURIComponent(token)}`;
}
