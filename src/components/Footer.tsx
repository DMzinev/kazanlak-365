"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Shield } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { useLanguage } from "./LanguageProvider";

export function Footer() {
  const pathname = usePathname();
  const { lang, t } = useLanguage();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="mt-16 border-t border-border bg-muted/60 pb-20 md:pb-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-display text-base font-semibold text-ink">
            {lang === "bg" ? BRAND_CONFIG.appNameBg : BRAND_CONFIG.appNameEn}
          </p>
          <p className="text-sm text-ink-muted">{t.footer.regionNote}</p>
          <p className="text-xs text-ink-muted">{t.footer.modularNote}</p>
        </div>

        <Link
          href="/admin"
          className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-muted"
        >
          <Shield className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span>{t.footer.adminLink}</span>
        </Link>
      </div>
    </footer>
  );
}
