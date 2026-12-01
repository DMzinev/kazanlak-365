"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, X } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
}

function extractPlaceTarget(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.startsWith("/places/")) {
      return trimmed;
    }
    const url = new URL(trimmed);
    if (url.pathname.includes("/places/")) {
      return `${url.pathname}${url.search}`;
    }
  } catch {
    const match = trimmed.match(/(\/places\/[^\s]+)/);
    if (match) return match[1];
  }
  return null;
}

export function QrScannerModal({ open, onClose }: QrScannerModalProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const readerId = useId().replace(/:/g, "");
  const [manualInput, setManualInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let scannerInstance: { stop: () => Promise<void>; clear: () => void } | null = null;

    async function startScanner() {
      try {
        setErrorMsg(null);
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!active) return;

        const scanner = new Html5Qrcode(readerId);
        scannerInstance = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            const target = extractPlaceTarget(decodedText);
            if (target) {
              scanner.stop().catch(() => undefined);
              onClose();
              router.push(target);
            } else {
              setErrorMsg(t.place.stampInvalidBanner);
            }
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch {
        if (active) {
          setErrorMsg(t.passport.cameraError);
        }
      }
    }

    startScanner();

    return () => {
      active = false;
      if (scannerInstance) {
        scannerInstance
          .stop()
          .then(() => {
            scannerInstance?.clear();
          })
          .catch(() => undefined);
      }
    };
  }, [open, readerId, router, onClose, t]);

  if (!open) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = extractPlaceTarget(manualInput);
    if (!target) {
      setErrorMsg(t.place.stampInvalidBanner);
      return;
    }
    onClose();
    router.push(target);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.passport.scannerTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-rose" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-ink">
              {t.passport.scannerTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.passport.closeBtn}
            className="rounded-full p-2 text-ink-muted hover:bg-muted hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm text-ink-muted">{t.passport.scannerHint}</p>

        <div
          id={readerId}
          className="mt-4 min-h-[240px] w-full overflow-hidden rounded-xl border border-border bg-muted"
        />

        {errorMsg && (
          <p className="mt-3 rounded-lg bg-rose-soft px-3 py-2 text-xs font-medium text-rose">
            {errorMsg}
          </p>
        )}

        <form onSubmit={handleManualSubmit} className="mt-4 flex gap-2">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder={t.passport.manualUrlPlaceholder}
            className="min-w-0 flex-1 rounded-xl border border-border bg-limestone px-3 py-2 text-sm text-ink"
          />
          <button
            type="submit"
            className="rounded-xl bg-rose px-4 py-2 text-sm font-semibold text-surface hover:opacity-90"
          >
            {t.passport.manualGoBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
