/**
 * Modular Brand & Region Configuration for Казанлък 365.
 *
 * HOW TO ADD YOUR LOGO LATER:
 * 1. Place your logo file at `public/brand/logo.svg` (or `.png`).
 * 2. Set `logoUrl: "/brand/logo.svg"` below.
 * 3. Adjust colors in `src/app/globals.css` under `:root` if needed.
 */

export interface CollectorRank {
  minStamps: number;
  titleBg: string;
  titleEn: string;
}

export const BRAND_CONFIG = {
  appNameBg: "Казанлък 365",
  appNameEn: "Kazanlak 365",
  shortName: "КЗ 365",
  logoUrl: null as string | null,

  taglineBg: "Открий Долината на розите и тракийските царе през цялата година",
  taglineEn: "Explore the Valley of Roses and Thracian Kings year-round",

  // Strictly scoped to Kazanlak Municipality
  regionNameBg: "Община Казанлък",
  regionNameEn: "Kazanlak Municipality",
  kazanlakCenter: [42.6194, 25.393] as [number, number],
  kazanlakBounds: [
    [42.5, 25.12],
    [42.82, 25.62],
  ] as [[number, number], [number, number]],

  collectorRanks: [
    {
      minStamps: 0,
      titleBg: "Пътешественик",
      titleEn: "Traveler",
    },
    {
      minStamps: 3,
      titleBg: "Откривател на Долината",
      titleEn: "Valley Explorer",
    },
    {
      minStamps: 8,
      titleBg: "Приятел на Розата",
      titleEn: "Friend of the Rose",
    },
    {
      minStamps: 13,
      titleBg: "Посланик на Казанлък 365",
      titleEn: "Kazanlak 365 Ambassador",
    },
  ] as CollectorRank[],

  features: {
    enableQrScanner: true,
    enableRoutes: true,
    enableProducers: true,
    enableGuestPassport: true,
  },
} as const;

export function getCollectorRank(collectedCount: number): CollectorRank {
  let current = BRAND_CONFIG.collectorRanks[0];
  for (const rank of BRAND_CONFIG.collectorRanks) {
    if (collectedCount >= rank.minStamps) {
      current = rank;
    }
  }
  return current;
}
