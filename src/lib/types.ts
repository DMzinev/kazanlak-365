export type PlaceKind = "landmark" | "event" | "producer";
export type SeasonKey = "spring" | "summer" | "autumn" | "winter" | "year_round";
export type CollectionGroup =
  | "thracian"
  | "roses"
  | "culture"
  | "nature"
  | "events"
  | "producers";

export interface PublicStampDTO {
  id: string;
  code: string;
  titleBg: string;
  titleEn: string;
  collectionGroup: string;
  badgeColor: string;
  scanCount: number;
  active: boolean;
}

export interface PlaceDTO {
  id: string;
  slug: string;
  kind: PlaceKind | string;
  subtype: string;
  nameBg: string;
  nameEn: string;
  shortDescBg: string;
  shortDescEn: string;
  fullDescBg: string;
  fullDescEn: string;
  bestTimeBg: string;
  bestTimeEn: string;
  bestSeasons: SeasonKey[];
  eventDateRangeBg: string | null;
  eventDateRangeEn: string | null;
  lat: number;
  lng: number;
  addressBg: string;
  addressEn: string;
  workingHoursBg: string;
  workingHoursEn: string;
  contactUrl: string | null;
  phone: string | null;
  imageUrl: string;
  isPublished: boolean;
  sortOrder: number;
  stamp: PublicStampDTO | null;
}

export interface RouteStopDTO {
  id: string;
  stopOrder: number;
  place: PlaceDTO;
}

export interface RouteDTO {
  id: string;
  slug: string;
  nameBg: string;
  nameEn: string;
  descBg: string;
  descEn: string;
  bestTimeBg: string;
  bestTimeEn: string;
  mode: "walking" | "cycling" | "driving" | string;
  difficulty: "easy" | "moderate" | "hard" | string;
  distanceKm: number;
  durationMin: number;
  pathCoords: [number, number][];
  isPublished: boolean;
  stops: RouteStopDTO[];
}

export function parseSeasons(raw: string | null | undefined): SeasonKey[] {
  if (!raw) return ["year_round"];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as SeasonKey[];
    }
  } catch {
    // ignore malformed json
  }
  return ["year_round"];
}

export function parsePathCoords(raw: string | null | undefined): [number, number][] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (pt): pt is [number, number] =>
          Array.isArray(pt) &&
          pt.length === 2 &&
          typeof pt[0] === "number" &&
          typeof pt[1] === "number"
      );
    }
  } catch {
    // ignore malformed json
  }
  return [];
}
