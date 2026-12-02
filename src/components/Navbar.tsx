"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Map as MapIcon, Route as RouteIcon, Stamp } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
import { useLanguage } from "./LanguageProvider";

export function Navbar() {
  const pathname = usePathname();
  const { lang, setLang, t } = useLanguage();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  const links = [
    { href: "/", label: t.nav.discover, icon: Compass },
    { href: "/map", label: t.nav.map, icon: MapIcon },
    { href: "/routes", label: t.nav.routes, icon: RouteIcon },
    { href: "/passport", label: t.nav.passport, icon: Stamp },
  ];

  const appTitle = lang === "bg" ? BRAND_CONFIG.appNameBg : BRAND_CONFIG.appNameEn;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-limestone/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-3 text-ink transition-opacity hover:opacity-85"
        >
          {BRAND_CONFIG.logoUrl ? (
            <img
              src={BRAND_CONFIG.logoUrl}
              alt={appTitle}
              className="h-9 w-auto object-contain"
            />
          ) : (
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full border border-rose bg-surface shadow-sm"
              aria-hidden="true"
            >
              <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
                <circle
                  cx="16"
                  cy="16"
                  r="13.5"
                  stroke="#C69214"
                  strokeWidth="1.2"
                  strokeDasharray="2.5 2"
                />
                <path
                  d="M16 7.5C19.2 10 21 12.8 21 15.6C21 18.7 18.8 20.8 16 20.8C13.2 20.8 11 18.7 11 15.6C11 12.8 12.8 10 16 7.5Z"
                  fill="#B31B2C"
                />
                <path
                  d="M16 10.6C17.8 12.2 18.6 14 18 15.8C17.5 17.2 16.5 17.8 16 17.8C15.5 17.8 14.5 17.2 14 15.8C13.4 14 14.2 12.2 16 10.6Z"
                  fill="#FCEAEC"
                  opacity="0.55"
                />
                <path
                  d="M16 20.8V25.5"
                  stroke="#2B6249"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M16 23.2C18 22 19.8 22.3 20.5 23.8C19 24.7 17.4 24.4 16 23.2Z"
                  fill="#2B6249"
                />
                <path
                  d="M16 23.2C14 22 12.2 22.3 11.5 23.8C13 24.7 14.6 24.4 16 23.2Z"
                  fill="#2B6249"
                />
              </svg>
            </span>
          )}
          <span className="flex flex-col leading-tight">
            <span className="font-display text-lg font-semibold tracking-tight text-ink">
              {appTitle}
            </span>
            <span className="text-xs text-ink-muted">
              {lang === "bg" ? BRAND_CONFIG.regionNameBg : BRAND_CONFIG.regionNameEn}
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {links.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-rose text-surface"
                    : "text-ink hover:bg-muted"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex rounded-full border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang("bg")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                lang === "bg" ? "bg-ink text-surface" : "text-ink-muted hover:text-ink"
              }`}
            >
              BG
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                lang === "en" ? "bg-ink text-surface" : "text-ink-muted hover:text-ink"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
