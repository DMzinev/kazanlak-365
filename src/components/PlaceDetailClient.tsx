"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Route as RouteIcon,
  Sparkles,
  Stamp,
  XCircle,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import {
  readCollectedStamps,
  saveCollectedStamp,
  type CollectedStampRecord,
} from "@/lib/passport-storage";
import type { PlaceDTO } from "@/lib/types";

const KazanlakMap = dynamic(() => import("./KazanlakMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[260px] w-full animate-pulse rounded-card border border-border bg-muted" />
  ),
});

interface RelatedRouteSummary {
  id: string;
  slug: string;
  nameBg: string;
  nameEn: string;
  distanceKm: number;
  durationMin: number;
}

interface PlaceDetailClientProps {
  place: PlaceDTO;
  routes: RelatedRouteSummary[];
  initialStampToken: string | null;
}

export function PlaceDetailClient({
  place,
  routes,
  initialStampToken,
}: PlaceDetailClientProps) {
  const { lang, t } = useLanguage();
  const [collectedRecord, setCollectedRecord] = useState<CollectedStampRecord | null>(null);
  const [stampBanner, setStampBanner] = useState<
    "verifying" | "unlocked" | "already" | "invalid" | null
  >(initialStampToken ? "verifying" : null);

  useEffect(() => {
    const existing = readCollectedStamps().find(
      (s) => place.stamp && s.code === place.stamp.code
    );
    if (existing) {
      setCollectedRecord(existing);
    }
  }, [place.stamp]);

  useEffect(() => {
    if (!initialStampToken) return;
    let active = true;

    async function verifyToken() {
      try {
        setStampBanner("verifying");
        const res = await fetch("/api/stamps/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: place.slug, token: initialStampToken }),
        });

        const data = await res.json();
        if (!active) return;

        if (!res.ok || !data.valid || !data.stamp) {
          setStampBanner("invalid");
          return;
        }

        const record: CollectedStampRecord = {
          code: data.stamp.code,
          placeSlug: data.stamp.placeSlug,
          titleBg: data.stamp.titleBg,
          titleEn: data.stamp.titleEn,
          collectionGroup: data.stamp.collectionGroup,
          badgeColor: data.stamp.badgeColor,
          collectedAt: new Date().toISOString(),
        };

        const result = saveCollectedStamp(record);
        const saved =
          result.stamps.find((s) => s.code === record.code) ?? record;
        setCollectedRecord(saved);
        setStampBanner(result.alreadyCollected ? "already" : "unlocked");
      } catch {
        if (active) setStampBanner("invalid");
      }
    }

    verifyToken();
    return () => {
      active = false;
    };
  }, [initialStampToken, place.slug]);

  const name = lang === "bg" ? place.nameBg : place.nameEn;
  const fullDesc = lang === "bg" ? place.fullDescBg : place.fullDescEn;
  const bestTime = lang === "bg" ? place.bestTimeBg : place.bestTimeEn;
  const eventDates = lang === "bg" ? place.eventDateRangeBg : place.eventDateRangeEn;
  const workingHours = lang === "bg" ? place.workingHoursBg : place.workingHoursEn;
  const address = lang === "bg" ? place.addressBg : place.addressEn;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.place.backToDiscover}</span>
      </Link>

      {/* Stamp Scan Status Banner */}
      {stampBanner === "verifying" && (
        <div className="rounded-card border border-gold bg-gold-soft px-5 py-4 text-sm font-semibold text-ink">
          {t.place.verifyingStamp}
        </div>
      )}

      {(stampBanner === "unlocked" || stampBanner === "already") && (
        <div className="flex flex-col justify-between gap-3 rounded-card border border-pine bg-pine-soft px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-pine">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-sm font-semibold">
              {stampBanner === "unlocked"
                ? t.place.stampSuccessBanner
                : t.place.stampAlreadyBanner}
            </p>
          </div>
          <Link
            href="/passport"
            className="inline-flex w-fit items-center gap-2 rounded-full bg-pine px-4 py-1.5 text-xs font-semibold text-surface hover:opacity-90"
          >
            <Stamp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.place.viewPassport}</span>
          </Link>
        </div>
      )}

      {stampBanner === "invalid" && (
        <div className="flex items-center gap-3 rounded-card border border-rose bg-rose-soft px-5 py-4 text-sm font-semibold text-rose">
          <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{t.place.stampInvalidBanner}</p>
        </div>
      )}

      {/* Header & Cover (Full uncropped photo stage) */}
      <header className="space-y-4">
        <div className="relative flex min-h-[300px] max-h-[480px] w-full items-center justify-center overflow-hidden rounded-card border border-border bg-muted p-4">
          <img
            src={place.imageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = "/images/cover-museum.svg";
            }}
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-xl"
          />
          <img
            src={place.imageUrl}
            alt={name}
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = "/images/cover-museum.svg";
            }}
            className="relative z-10 max-h-[440px] w-auto max-w-full rounded-xl object-contain shadow-lg"
          />
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-rose-soft px-3 py-1 text-xs font-semibold text-rose">
              {place.kind === "event"
                ? t.filters.event
                : place.kind === "producer"
                ? t.filters.producer
                : t.filters.landmark}
            </span>
            {eventDates && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-gold">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{eventDates}</span>
              </span>
            )}
          </div>

          <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">
            {name}
          </h1>
        </div>
      </header>

      {/* Best Time to Visit Highlight */}
      <section className="rounded-card border border-gold/40 bg-gold-soft/70 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
              <Sparkles className="h-4 w-4 text-gold" aria-hidden="true" />
              <span>{t.place.bestTimeTitle}</span>
            </h2>
            <p className="text-sm text-ink">{bestTime}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {place.bestSeasons.map((season) => (
              <span
                key={season}
                className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink"
              >
                {t.filters[season] ?? season}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Main Description & Practical Info */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <section className="space-y-4 rounded-card border border-border bg-surface p-6 md:col-span-2">
          <h2 className="font-display text-xl font-semibold text-ink">
            {t.place.aboutTitle}
          </h2>
          <p className="whitespace-pre-line text-base leading-relaxed text-ink-muted">
            {fullDesc}
          </p>

          {routes.length > 0 && (
            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-ink">
                {t.place.routesWithStop}
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {routes.map((r) => (
                  <Link
                    key={r.id}
                    href={`/routes/${r.slug}`}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-limestone px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                  >
                    <RouteIcon className="h-3.5 w-3.5 text-rose" aria-hidden="true" />
                    <span>{lang === "bg" ? r.nameBg : r.nameEn}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-4 rounded-card border border-border bg-surface p-6">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <Clock className="h-3.5 w-3.5 text-rose" aria-hidden="true" />
              <span>{t.place.hoursTitle}</span>
            </h3>
            <p className="text-sm font-medium text-ink">{workingHours}</p>
          </div>

          <div className="space-y-1 border-t border-border pt-3">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <MapPin className="h-3.5 w-3.5 text-rose" aria-hidden="true" />
              <span>{t.place.addressTitle}</span>
            </h3>
            <p className="text-sm font-medium text-ink">{address}</p>
          </div>

          {(place.phone || place.contactUrl) && (
            <div className="space-y-2 border-t border-border pt-3">
              <h3 className="text-xs font-semibold text-ink-muted">
                {t.place.contactTitle}
              </h3>
              {place.phone && (
                <a
                  href={`tel:${place.phone}`}
                  className="flex items-center gap-2 text-sm font-medium text-rose hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{place.phone}</span>
                </a>
              )}
              {place.contactUrl && (
                <a
                  href={place.contactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm font-medium text-rose hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{place.contactUrl.replace(/^https?:\/\//, "")}</span>
                </a>
              )}
            </div>
          )}

          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose px-4 py-2.5 text-sm font-semibold text-surface hover:opacity-90"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            <span>{t.place.openInMaps}</span>
          </a>
        </aside>
      </div>

      {/* Digital Stamp Status Card */}
      {place.stamp && (
        <section className="rounded-card border border-border bg-surface p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-dashed"
                style={{
                  borderColor: collectedRecord ? "#2E5A44" : place.stamp.badgeColor,
                  backgroundColor: collectedRecord ? "#E5EFE9" : "#F2ECE2",
                }}
              >
                {collectedRecord ? (
                  <CheckCircle2 className="h-7 w-7 text-pine" aria-hidden="true" />
                ) : (
                  <Stamp className="h-7 w-7 text-ink-muted" aria-hidden="true" />
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink-muted">
                  {t.place.stampSectionTitle}
                </p>
                <h2 className="font-display text-xl font-semibold text-ink">
                  {lang === "bg" ? place.stamp.titleBg : place.stamp.titleEn}
                </h2>
                {collectedRecord ? (
                  <p className="text-sm font-medium text-pine">
                    {t.place.stampCollected} ({t.place.stampCollectedOn}{" "}
                    {new Date(collectedRecord.collectedAt).toLocaleDateString(
                      lang === "bg" ? "bg-BG" : "en-US"
                    )}
                    )
                  </p>
                ) : (
                  <p className="max-w-xl text-sm text-ink-muted">
                    {t.place.stampLockedHint}
                  </p>
                )}
              </div>
            </div>

            <Link
              href="/passport"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-limestone px-4 py-2 text-sm font-semibold text-ink hover:bg-muted"
            >
              <Stamp className="h-4 w-4 text-gold" aria-hidden="true" />
              <span>{t.place.viewPassport}</span>
            </Link>
          </div>
        </section>
      )}

      {/* Location Mini-Map */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">
          {t.place.addressTitle}
        </h2>
        <KazanlakMap
          places={[place]}
          collectedCodes={collectedRecord ? [collectedRecord.code] : []}
          selectedPlaceId={place.id}
          center={[place.lat, place.lng]}
          zoom={14}
          heightClassName="h-[280px]"
        />
      </section>
    </div>
  );
}
