"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, Navigation, Stamp } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import {
  PASSPORT_UPDATED_EVENT,
  readCollectedStamps,
} from "@/lib/passport-storage";
import type { PlaceDTO, RouteDTO } from "@/lib/types";

const KazanlakMap = dynamic(() => import("./KazanlakMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[520px] w-full animate-pulse rounded-card border border-border bg-muted" />
  ),
});

interface MapExplorerClientProps {
  places: PlaceDTO[];
  routes: RouteDTO[];
}

export function MapExplorerClient({ places, routes }: MapExplorerClientProps) {
  const { lang, t } = useLanguage();
  const [kindFilter, setKindFilter] = useState<"all" | "landmark" | "event" | "producer">("all");
  const [selectedRouteId, setSelectedRouteId] = useState<string>("none");
  const [selectedPlace, setSelectedPlace] = useState<PlaceDTO | null>(places[0] ?? null);
  const [collectedCodes, setCollectedCodes] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => {
      setCollectedCodes(readCollectedStamps().map((s) => s.code));
    };
    sync();
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PASSPORT_UPDATED_EVENT, sync);
  }, []);

  const filteredPlaces = useMemo(() => {
    if (kindFilter === "all") return places;
    return places.filter((p) => p.kind === kindFilter);
  }, [places, kindFilter]);

  const activeRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) ?? null,
    [routes, selectedRouteId]
  );

  const collectedSet = useMemo(() => new Set(collectedCodes), [collectedCodes]);

  const selectedIsCollected = Boolean(
    selectedPlace?.stamp && collectedSet.has(selectedPlace.stamp.code)
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">{t.map.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t.map.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="route-overlay-select" className="text-xs font-semibold text-ink-muted">
            {t.map.routeOverlay}:
          </label>
          <select
            id="route-overlay-select"
            value={selectedRouteId}
            onChange={(e) => setSelectedRouteId(e.target.value)}
            className="rounded-full border border-border bg-surface px-4 py-2 text-sm text-ink"
          >
            <option value="none">{t.map.noRouteOverlay}</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {lang === "bg" ? r.nameBg : r.nameEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {(["all", "landmark", "event", "producer"] as const).map((k) => {
          const label =
            k === "all"
              ? t.filters.all
              : k === "landmark"
              ? t.filters.landmark
              : k === "event"
              ? t.filters.event
              : t.filters.producer;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                kindFilter === k
                  ? "bg-rose text-surface"
                  : "border border-border bg-surface text-ink hover:bg-muted"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Map + Selected Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <KazanlakMap
            places={filteredPlaces}
            collectedCodes={collectedCodes}
            selectedPlaceId={selectedPlace?.id ?? null}
            onSelectPlace={(p) => setSelectedPlace(p)}
            routeCoords={activeRoute ? activeRoute.pathCoords : []}
            heightClassName="h-[440px] sm:h-[520px]"
          />
        </div>

        <aside className="flex flex-col justify-between rounded-card border border-border bg-surface p-5">
          {selectedPlace ? (
            <div className="space-y-4">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-muted">
                <img
                  src={selectedPlace.imageUrl}
                  alt={lang === "bg" ? selectedPlace.nameBg : selectedPlace.nameEn}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/images/cover-museum.svg";
                  }}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="space-y-2">
                {selectedPlace.stamp && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      selectedIsCollected
                        ? "bg-pine-soft text-pine"
                        : "bg-gold-soft text-gold"
                    }`}
                  >
                    {selectedIsCollected ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Stamp className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {selectedIsCollected
                        ? t.map.collectedBadge
                        : t.map.uncollectedBadge}
                    </span>
                  </span>
                )}

                <h2 className="font-display text-2xl font-semibold text-ink">
                  {lang === "bg" ? selectedPlace.nameBg : selectedPlace.nameEn}
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">
                  {lang === "bg" ? selectedPlace.shortDescBg : selectedPlace.shortDescEn}
                </p>

                <div className="rounded-xl bg-limestone p-3 text-xs text-ink">
                  <p className="flex items-start gap-2">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose" aria-hidden="true" />
                    <span>
                      {lang === "bg" ? selectedPlace.bestTimeBg : selectedPlace.bestTimeEn}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Link
                  href={`/places/${selectedPlace.slug}`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-rose px-4 py-2.5 text-sm font-semibold text-surface hover:opacity-90"
                >
                  <span>{t.map.detailsBtn}</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPlace.lat},${selectedPlace.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-limestone px-4 py-2.5 text-sm font-semibold text-ink hover:bg-muted"
                >
                  <Navigation className="h-4 w-4 text-rose" aria-hidden="true" />
                  <span>{t.map.directionsBtn}</span>
                </a>
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">{t.filters.noResults}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
