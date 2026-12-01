"use client";

export interface CollectedStampRecord {
  code: string;
  placeSlug: string;
  titleBg: string;
  titleEn: string;
  collectionGroup: string;
  badgeColor: string;
  collectedAt: string;
}

const STORAGE_KEY = "kazanlak365_passport_v1";
export const PASSPORT_UPDATED_EVENT = "kazanlak365:passport-updated";

export function readCollectedStamps(): CollectedStampRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CollectedStampRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveCollectedStamp(record: CollectedStampRecord): {
  alreadyCollected: boolean;
  stamps: CollectedStampRecord[];
} {
  const existing = readCollectedStamps();
  if (existing.some((item) => item.code === record.code)) {
    return { alreadyCollected: true, stamps: existing };
  }
  const updated = [record, ...existing];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(PASSPORT_UPDATED_EVENT));
  }
  return { alreadyCollected: false, stamps: updated };
}

export function clearCollectedStamps(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(PASSPORT_UPDATED_EVENT));
}
