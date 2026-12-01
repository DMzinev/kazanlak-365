"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, RefreshCw } from "lucide-react";
import type { PlaceDTO } from "@/lib/types";

interface QrAsset {
  placeId: string;
  slug: string;
  stampCode: string;
  scanUrl: string;
  dataUrl: string;
}

export function AdminQrClient({ places }: { places: PlaceDTO[] }) {
  const stampable = places.filter((p) => p.stamp);
  const [qrMap, setQrMap] = useState<Record<string, QrAsset>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [rotatingId, setRotatingId] = useState<string | null>(null);

  const loadQrForPlace = async (placeId: string) => {
    const res = await fetch(`/api/admin/qr/${placeId}?format=json`);
    if (res.ok) {
      const data = (await res.json()) as QrAsset;
      setQrMap((prev) => ({ ...prev, [placeId]: data }));
    }
  };

  useEffect(() => {
    stampable.forEach((p) => {
      loadQrForPlace(p.id);
    });
  }, []);

  const handleCopy = async (placeId: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(placeId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRotate = async (placeId: string) => {
    setRotatingId(placeId);
    try {
      const res = await fetch(`/api/admin/places/${placeId}/rotate-qr`, {
        method: "POST",
      });
      if (res.ok) {
        await loadQrForPlace(placeId);
      }
    } finally {
      setRotatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">
          QR Code Studio
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Each QR code points directly to the site&apos;s information page and unlocks its
          Digital Passport stamp automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {stampable.map((place) => {
          const qr = qrMap[place.id];
          return (
            <div
              key={place.id}
              className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-rose">
                    {place.stamp?.code}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {place.stamp?.scanCount ?? 0} scans
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  {place.nameBg}
                </h2>
                <p className="text-xs text-ink-muted">{place.nameEn}</p>
              </div>

              <div className="flex items-center justify-center rounded-xl border border-border bg-limestone p-4">
                {qr ? (
                  <img
                    src={qr.dataUrl}
                    alt={`QR for ${place.slug}`}
                    className="h-44 w-44 object-contain"
                  />
                ) : (
                  <div className="h-44 w-44 animate-pulse rounded-lg bg-muted" />
                )}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/admin/qr/${place.id}?format=png`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-rose px-3 py-2 text-xs font-semibold text-surface hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>PNG</span>
                  </a>
                  <a
                    href={`/api/admin/qr/${place.id}?format=svg`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-limestone px-3 py-2 text-xs font-semibold text-ink hover:bg-muted"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>SVG</span>
                  </a>
                </div>

                {qr && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(place.id, qr.scanUrl)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                    >
                      {copiedId === place.id ? (
                        <Check className="h-3.5 w-3.5 text-pine" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedId === place.id ? "Copied" : "Copy Link"}</span>
                    </button>

                    <a
                      href={qr.scanUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Demo Scan</span>
                    </a>
                  </div>
                )}

                <button
                  type="button"
                  disabled={rotatingId === place.id}
                  onClick={() => handleRotate(place.id)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {rotatingId === place.id ? "Rotating..." : "Rotate Secret Token"}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
