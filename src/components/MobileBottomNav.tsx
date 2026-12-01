"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Map as MapIcon, Route as RouteIcon, Stamp } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { t } = useLanguage();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  const items = [
    { href: "/", label: t.nav.discover, icon: Compass },
    { href: "/map", label: t.nav.map, icon: MapIcon },
    { href: "/routes", label: t.nav.routes, icon: RouteIcon },
    { href: "/passport", label: t.nav.passport, icon: Stamp },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden"
    >
      <div className="grid grid-cols-4">
        {items.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium ${
                active ? "text-rose" : "text-ink-muted"
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
