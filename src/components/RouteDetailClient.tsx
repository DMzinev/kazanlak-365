"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock, Navigation, Stamp } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import {
  PASSPORT_UPDATED_EVENT,
  readCollectedStamps,
} from "@/lib/passport-storage";
import type { RouteDTO } from "@/lib/types";

const KazanlakMap = dynamic(() => import("./KazanlakMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[420px] w-full animate-pulse rounded-card border border-border bg-muted" />
  ),
});

export function RouteDetailClient({ route }: { route: RouteDTO }) {
  const { lang, t } = useLanguage();
  const [collectedCodes, setCollectedCodes] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setCollectedCodes(readCollectedStamps().map((s) => s.code));
    sync();
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PASSPORT_UPDATED_EVENT, sync);
  }, []);

  const collectedSet = new Set(collectedCodes);
  const stopPlaces = route.stops.map((s) => s.place);
  const stampableCount = stopPlaces.filter((p) => p.stamp).length;
  const collectedCount = stopPlaces.filter(
    (p) => p.stamp && collectedSet.has(p.stamp.code)
  ).length;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <Link
        href="/routes"
        className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.routes.title}</span>
      </Link>

      <header className="space-y-4 rounded-card border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="rounded-full bg-rose-soft px-3 py-1 text-xs font-semibold text-rose">
            {t.routes.modes[route.mode as keyof typeof t.routes.modes] ?? route.mode}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-gold">
            <Stamp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t.routes.stampsOnRoute}: {collectedCount} / {stampableCount}
            </span>
          </span>
        </div>

        <h1 className="font-display text-3xl font-bold text-ink">
          {lang === "bg" ? route.nameBg : route.nameEn}
        </h1>
        <p className="text-base text-ink-muted">
          {lang === "bg" ? route.descBg : route.descEn}
        </p>

        <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-ink-muted">{t.routes.distance}</p>
            <p className="font-semibold text-ink">
              {route.distanceKm} {t.routes.kmUnit}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">{t.routes.duration}</p>
            <p className="font-semibold text-ink">
              {route.durationMin} {t.routes.minUnit}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">{t.routes.difficulty}</p>
            <p className="font-semibold text-ink">
              {t.routes.difficulties[
                route.difficulty as keyof typeof t.routes.difficulties
              ] ?? route.difficulty}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">{t.routes.bestTime}</p>
            <p className="flex items-start gap-1.5 font-medium text-ink">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose" aria-hidden="true" />
              <span>{lang === "bg" ? route.bestTimeBg : route.bestTimeEn}</span>
            </p>
          </div>
        </div>
      </header>

      <KazanlakMap
        places={stopPlaces}
        collectedCodes={collectedCodes}
        routeCoords={route.pathCoords}
        numberedStops
        heightClassName="h-[420px]"
      />

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-ink">
          {t.routes.stopsTitle}
        </h2>

        <div className="space-y-3">
          {route.stops.map((stop) => {
            const p = stop.place;
            const collected = Boolean(p.stamp && collectedSet.has(p.stamp.code));
            return (
              <div
                key={stop.id}
                className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose text-sm font-bold text-surface">
                    {stop.stopOrder}
                  </span>
                  <div className="space-y-1">
                    <Link
                      href={`/places/${p.slug}`}
                      className="font-display text-lg font-semibold text-ink hover:text-rose"
                    >
                      {lang === "bg" ? p.nameBg : p.nameEn}
                    </Link>
                    <p className="text-sm text-ink-muted">
                      {lang === "bg" ? p.shortDescBg : p.shortDescEn}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {lang === "bg" ? p.bestTimeBg : p.bestTimeEn}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {p.stamp && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                        collected
                          ? "bg-pine-soft text-pine"
                          : "bg-muted text-ink-muted"
                      }`}
                    >
                      {collected ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Stamp className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{p.stamp.code}</span>
                    </span>
                  )}

                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-limestone px-3 py-1.5 text-xs font-semibold text-ink hover:bg-muted"
                  >
                    <Navigation className="h-3.5 w-3.5 text-rose" aria-hidden="true" />
                    <span>{t.map.directionsBtn}</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
