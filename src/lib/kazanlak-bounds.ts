import { BRAND_CONFIG } from "@/config/brand";

/**
 * Geographic bounding box for Kazanlak Municipality.
 * Covers Kazanlak town, Koprinka, Rozovo, Enina, Kran, Sheynovo,
 * Shipka town, and Shipka Peak within municipal range.
 */
export const KAZANLAK_BOUNDS = {
  south: BRAND_CONFIG.kazanlakBounds[0][0], // 42.50
  west: BRAND_CONFIG.kazanlakBounds[0][1],  // 25.12
  north: BRAND_CONFIG.kazanlakBounds[1][0], // 42.82
  east: BRAND_CONFIG.kazanlakBounds[1][1],  // 25.62
} as const;

export function isInsideKazanlakRegion(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return false;
  }
  return (
    lat >= KAZANLAK_BOUNDS.south &&
    lat <= KAZANLAK_BOUNDS.north &&
    lng >= KAZANLAK_BOUNDS.west &&
    lng <= KAZANLAK_BOUNDS.east
  );
}
