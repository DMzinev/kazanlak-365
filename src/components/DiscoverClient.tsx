"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Map as MapIcon,
  Search,
  Sparkles,
  Stamp,
  Store,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import {
  PASSPORT_UPDATED_EVENT,
  readCollectedStamps,
} from "@/lib/passport-storage";
import type { PlaceDTO, SeasonKey } from "@/lib/types";

interface DiscoverClientProps {
  places: PlaceDTO[];
}

const SEASONS: Array<"all" | SeasonKey> = [
  "all",
  "spring",
  "summer",
  "autumn",
  "winter",
  "year_round",
];

export function DiscoverClient({ places }: DiscoverClientProps) {
  const { lang, t } = useLanguage();
  const [kindFilter, setKindFilter] = useState<"all" | "landmark" | "event" | "producer">("all");
  const [seasonFilter, setSeasonFilter] = useState<"all" | SeasonKey>("all");
  const [query, setQuery] = useState("");
  const [collectedCodes, setCollectedCodes] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => {
      setCollectedCodes(readCollectedStamps().map((s) => s.code));
    };
    sync();
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PASSPORT_UPDATED_EVENT, sync);
  }, []);

  const totalStamps = useMemo(
    () => places.filter((p) => p.stamp && p.stamp.active).length,
    [places]
  );

  const collectedSet = useMemo(() => new Set(collectedCodes), [collectedCodes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return places.filter((p) => {
      if (kindFilter !== "all" && p.kind !== kindFilter) return false;
      if (
        seasonFilter !== "all" &&
        !p.bestSeasons.includes(seasonFilter) &&
        !p.bestSeasons.includes("year_round")
      ) {
        return false;
      }
      if (q) {
        const hay = `${p.nameBg} ${p.nameEn} ${p.shortDescBg} ${p.shortDescEn} ${p.addressBg} ${p.addressEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [places, kindFilter, seasonFilter, query]);

  const kindLabel = (kind: string) => {
    if (kind === "event") return t.filters.event;
    if (kind === "producer") return t.filters.producer;
    return t.filters.landmark;
  };

  const kindBadgeClass = (kind: string) => {
    if (kind === "event") return "bg-gold-soft text-gold";
    if (kind === "producer") return "bg-pine-soft text-pine";
    return "bg-rose-soft text-rose";
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Hero Section */}
      <section className="rounded-card border border-border bg-surface p-6 sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-rose-soft px-3 py-1 text-xs font-semibold text-rose">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.hero.regionTag}</span>
            </span>
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl">
              {t.hero.title}
            </h1>
            <p className="text-base leading-relaxed text-ink-muted sm:text-lg">
              {t.hero.subtitle}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/map"
                className="inline-flex items-center gap-2 rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-surface transition-opacity hover:opacity-90"
              >
                <MapIcon className="h-4 w-4" aria-hidden="true" />
                <span>{t.hero.ctaMap}</span>
              </Link>
              <Link
                href="/passport"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-limestone px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-muted"
              >
                <Stamp className="h-4 w-4 text-gold" aria-hidden="true" />
                <span>{t.hero.ctaPassport}</span>
              </Link>
            </div>
          </div>

          <Link
            href="/passport"
            className="flex items-center gap-4 rounded-xl border border-border bg-limestone px-5 py-4 transition-colors hover:bg-muted"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-soft text-gold">
              <Stamp className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium text-ink-muted">
                {t.hero.passportProgress}
              </p>
              <p className="font-display text-2xl font-bold text-ink">
                {collectedCodes.length} / {totalStamps}
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Filters & Search */}
      <section className="mt-8 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Category filter">
            {(["all", "landmark", "event", "producer"] as const).map((k) => {
              const label =
                k === "all"
                  ? t.filters.all
                  : k === "landmark"
                  ? t.filters.landmark
                  : k === "event"
                  ? t.filters.event
                  : t.filters.producer;
              const active = kindFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setKindFilter(k)}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-ink text-surface"
                      : "border border-border bg-surface text-ink hover:bg-muted"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.filters.searchPlaceholder}
              className="w-full rounded-full border border-border bg-surface py-2 pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
            {t.filters.seasonLabel}
          </span>
          {SEASONS.map((season) => {
            const label =
              season === "all" ? t.filters.seasonAll : t.filters[season];
            const active = seasonFilter === season;
            return (
              <button
                key={season}
                type="button"
                onClick={() => setSeasonFilter(season)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-rose text-surface"
                    : "border border-border bg-surface text-ink-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-card border border-border bg-surface p-10 text-center text-ink-muted">
          {t.filters.noResults}
        </div>
      ) : (
        <section className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((place) => {
            const name = lang === "bg" ? place.nameBg : place.nameEn;
            const shortDesc = lang === "bg" ? place.shortDescBg : place.shortDescEn;
            const bestTime = lang === "bg" ? place.bestTimeBg : place.bestTimeEn;
            const eventDates =
              lang === "bg" ? place.eventDateRangeBg : place.eventDateRangeEn;
            const isCollected = Boolean(
              place.stamp && collectedSet.has(place.stamp.code)
            );

            return (
              <Link
                key={place.id}
                href={`/places/${place.slug}`}
                className="group flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-surface transition-transform hover:-translate-y-0.5"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <img
                    src={place.imageUrl}
                    alt={name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/images/cover-museum.svg";
                    }}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${kindBadgeClass(
                      place.kind
                    )}`}
                  >
                    {place.kind === "producer" && (
                      <Store className="h-3 w-3" aria-hidden="true" />
                    )}
                    {place.kind === "event" && (
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                    )}
                    {kindLabel(place.kind)}
                  </span>

                  {place.stamp && (
                    <span
                      className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        isCollected
                          ? "bg-pine text-surface"
                          : "bg-surface/90 text-ink"
                      }`}
                    >
                      {isCollected ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Stamp className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                      )}
                      <span>{place.stamp.code}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-2">
                    {eventDates && (
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{eventDates}</span>
                      </p>
                    )}
                    <h2 className="font-display text-xl font-semibold text-ink group-hover:text-rose">
                      {name}
                    </h2>
                    <p className="line-clamp-2 text-sm leading-relaxed text-ink-muted">
                      {shortDesc}
                    </p>
                  </div>

                  <div className="border-t border-border pt-3 text-xs text-ink-muted">
                    <p className="flex items-start gap-2">
                      <Clock
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose"
                        aria-hidden="true"
                      />
                      <span>{bestTime}</span>
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}
