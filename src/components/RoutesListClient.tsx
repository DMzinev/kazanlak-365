"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Clock, Compass, Footprints, Car, Bike, Stamp } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import {
  PASSPORT_UPDATED_EVENT,
  readCollectedStamps,
} from "@/lib/passport-storage";
import type { RouteDTO } from "@/lib/types";

export function RoutesListClient({ routes }: { routes: RouteDTO[] }) {
  const { lang, t } = useLanguage();
  const [collectedCodes, setCollectedCodes] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setCollectedCodes(readCollectedStamps().map((s) => s.code));
    sync();
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PASSPORT_UPDATED_EVENT, sync);
  }, []);

  const collectedSet = new Set(collectedCodes);

  const ModeIcon = ({ mode }: { mode: string }) => {
    if (mode === "driving") return <Car className="h-4 w-4" aria-hidden="true" />;
    if (mode === "cycling") return <Bike className="h-4 w-4" aria-hidden="true" />;
    return <Footprints className="h-4 w-4" aria-hidden="true" />;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">{t.routes.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t.routes.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {routes.map((route) => {
          const name = lang === "bg" ? route.nameBg : route.nameEn;
          const desc = lang === "bg" ? route.descBg : route.descEn;
          const bestTime = lang === "bg" ? route.bestTimeBg : route.bestTimeEn;
          const stampableStops = route.stops.filter((s) => s.place.stamp);
          const collectedOnRoute = stampableStops.filter(
            (s) => s.place.stamp && collectedSet.has(s.place.stamp.code)
          ).length;

          return (
            <Link
              key={route.id}
              href={`/routes/${route.slug}`}
              className="flex flex-col justify-between gap-5 rounded-card border border-border bg-surface p-6 transition-transform hover:-translate-y-0.5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-soft px-3 py-1 text-xs font-semibold text-rose">
                    <ModeIcon mode={route.mode} />
                    <span>
                      {t.routes.modes[route.mode as keyof typeof t.routes.modes] ??
                        route.mode}
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-gold">
                    <Stamp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {collectedOnRoute} / {stampableStops.length}
                    </span>
                  </span>
                </div>

                <h2 className="font-display text-2xl font-semibold text-ink">
                  {name}
                </h2>
                <p className="text-sm leading-relaxed text-ink-muted">{desc}</p>
              </div>

              <div className="space-y-3 border-t border-border pt-4 text-xs text-ink-muted">
                <div className="grid grid-cols-3 gap-2 text-ink">
                  <div>
                    <p className="text-ink-muted">{t.routes.distance}</p>
                    <p className="font-semibold">
                      {route.distanceKm} {t.routes.kmUnit}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">{t.routes.duration}</p>
                    <p className="font-semibold">
                      {route.durationMin} {t.routes.minUnit}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">{t.routes.difficulty}</p>
                    <p className="font-semibold">
                      {t.routes.difficulties[
                        route.difficulty as keyof typeof t.routes.difficulties
                      ] ?? route.difficulty}
                    </p>
                  </div>
                </div>

                <p className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose" aria-hidden="true" />
                  <span>{bestTime}</span>
                </p>

                <p className="flex items-center gap-1.5 font-semibold text-rose">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{route.stops.length} {t.routes.stopsTitle.toLowerCase()}</span>
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
