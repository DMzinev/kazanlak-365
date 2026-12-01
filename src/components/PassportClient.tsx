"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Lock,
  QrCode,
  RotateCcw,
  Stamp,
} from "lucide-react";
import { getCollectorRank } from "@/config/brand";
import { useLanguage } from "./LanguageProvider";
import { QrScannerModal } from "./QrScannerModal";
import {
  clearCollectedStamps,
  PASSPORT_UPDATED_EVENT,
  readCollectedStamps,
  type CollectedStampRecord,
} from "@/lib/passport-storage";
import type { PlaceDTO } from "@/lib/types";

export function PassportClient({ places }: { places: PlaceDTO[] }) {
  const { lang, t } = useLanguage();
  const [collected, setCollected] = useState<CollectedStampRecord[]>([]);
  const [filter, setFilter] = useState<"all" | "collected" | "remaining">("all");
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const sync = () => setCollected(readCollectedStamps());
    sync();
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PASSPORT_UPDATED_EVENT, sync);
  }, []);

  const stampablePlaces = useMemo(
    () => places.filter((p) => p.stamp && p.stamp.active),
    [places]
  );

  const collectedByCode = useMemo(
    () => new Map(collected.map((c) => [c.code, c])),
    [collected]
  );

  const collectedCount = stampablePlaces.filter(
    (p) => p.stamp && collectedByCode.has(p.stamp.code)
  ).length;

  const totalCount = stampablePlaces.length;
  const pct = totalCount > 0 ? Math.round((collectedCount / totalCount) * 100) : 0;
  const rank = getCollectorRank(collectedCount);

  const visiblePlaces = useMemo(() => {
    return stampablePlaces.filter((p) => {
      const hasIt = Boolean(p.stamp && collectedByCode.has(p.stamp.code));
      if (filter === "collected") return hasIt;
      if (filter === "remaining") return !hasIt;
      return true;
    });
  }, [stampablePlaces, collectedByCode, filter]);

  const handleReset = () => {
    if (window.confirm(t.passport.resetConfirm)) {
      clearCollectedStamps();
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      {/* Passport Header Booklet */}
      <section className="rounded-card border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold text-ink">
              {t.passport.title}
            </h1>
            <p className="text-sm text-ink-muted">{t.passport.subtitle}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-surface hover:opacity-90"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>{t.passport.scanQrBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-limestone px-4 py-2.5 text-sm font-medium text-ink-muted hover:bg-muted hover:text-ink"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t.passport.resetBtn}</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-border pt-6 md:grid-cols-2">
          <div className="flex items-center gap-4 rounded-xl bg-limestone p-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-soft text-gold">
              <Award className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium text-ink-muted">
                {t.passport.rankLabel}
              </p>
              <p className="font-display text-xl font-semibold text-ink">
                {lang === "bg" ? rank.titleBg : rank.titleEn}
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2 rounded-xl bg-limestone p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span>{t.passport.progressLabel}</span>
              <span>
                {collectedCount} / {totalCount} ({pct}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-rose"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["all", "collected", "remaining"] as const).map((key) => {
          const label =
            key === "all"
              ? t.passport.filterAll
              : key === "collected"
              ? t.passport.filterCollected
              : t.passport.filterRemaining;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                filter === key
                  ? "bg-ink text-surface"
                  : "border border-border bg-surface text-ink hover:bg-muted"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Stamp Collection Grid */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePlaces.map((place) => {
          const stamp = place.stamp!;
          const record = collectedByCode.get(stamp.code);
          const groupLabel =
            t.passport.groups[
              stamp.collectionGroup as keyof typeof t.passport.groups
            ] ?? stamp.collectionGroup;

          return (
            <Link
              key={place.id}
              href={`/places/${place.slug}`}
              className={`flex flex-col justify-between gap-4 rounded-card border p-5 transition-transform hover:-translate-y-0.5 ${
                record
                  ? "border-gold/50 bg-surface"
                  : "border-dashed border-border bg-muted/40"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2"
                  style={{
                    borderColor: record ? stamp.badgeColor : "#D5CCBE",
                    backgroundColor: record ? "#FAF7F2" : "#EDE7DC",
                    color: record ? stamp.badgeColor : "#8C8277",
                  }}
                >
                  {record ? (
                    <Stamp className="h-7 w-7" aria-hidden="true" />
                  ) : (
                    <Lock className="h-6 w-6" aria-hidden="true" />
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    record
                      ? "bg-pine-soft text-pine"
                      : "bg-surface text-ink-muted"
                  }`}
                >
                  {record && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{stamp.code}</span>
                </span>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink-muted">{groupLabel}</p>
                <h2 className="font-display text-lg font-semibold text-ink">
                  {lang === "bg" ? stamp.titleBg : stamp.titleEn}
                </h2>
                <p className="text-sm text-ink-muted">
                  {lang === "bg" ? place.nameBg : place.nameEn}
                </p>
              </div>

              <div className="border-t border-border pt-3 text-xs">
                {record ? (
                  <p className="font-medium text-pine">
                    {t.place.stampCollectedOn}{" "}
                    {new Date(record.collectedAt).toLocaleDateString(
                      lang === "bg" ? "bg-BG" : "en-US"
                    )}
                  </p>
                ) : (
                  <p className="font-medium text-rose">{t.passport.openSite}</p>
                )}
              </div>
            </Link>
          );
        })}
      </section>

      <QrScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
}
