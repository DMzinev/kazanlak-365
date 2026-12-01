import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [landmarks, events, producers, routes, stamps] = await Promise.all([
    prisma.place.count({ where: { kind: "landmark" } }),
    prisma.place.count({ where: { kind: "event" } }),
    prisma.place.count({ where: { kind: "producer" } }),
    prisma.route.count(),
    prisma.stamp.findMany({
      include: {
        place: { select: { slug: true, nameBg: true, nameEn: true, kind: true } },
      },
      orderBy: { scanCount: "desc" },
    }),
  ]);

  const totalScans = stamps.reduce((sum, s) => sum + s.scanCount, 0);

  return (
    <AdminShell email={session.email}>
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage Kazanlak landmarks, seasonal events, producers, routes, and QR stamps.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: "Landmarks", value: landmarks },
            { label: "Events", value: events },
            { label: "Producers", value: producers },
            { label: "Routes", value: routes },
            { label: "QR Scans", value: totalScans },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-card border border-border bg-surface p-5"
            >
              <p className="text-xs font-medium text-ink-muted">{stat.label}</p>
              <p className="mt-1 font-display text-3xl font-bold text-ink">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/places"
            className="rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-surface hover:opacity-90"
          >
            Manage Places & Events
          </Link>
          <Link
            href="/admin/routes"
            className="rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-muted"
          >
            Manage Routes
          </Link>
          <Link
            href="/admin/qr"
            className="rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-muted"
          >
            Open QR Code Studio
          </Link>
        </div>

        <section className="rounded-card border border-border bg-surface p-6">
          <h2 className="font-display text-xl font-semibold text-ink">
            Stamp Scan Activity
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-ink-muted">
                  <th className="py-2 pr-4 font-semibold">Code</th>
                  <th className="py-2 pr-4 font-semibold">Place</th>
                  <th className="py-2 pr-4 font-semibold">Kind</th>
                  <th className="py-2 font-semibold">Scans</th>
                </tr>
              </thead>
              <tbody>
                {stamps.map((s) => (
                  <tr key={s.id} className="border-b border-border/60 last:border-none">
                    <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-rose">
                      {s.code}
                    </td>
                    <td className="py-2.5 pr-4 text-ink">{s.place.nameBg}</td>
                    <td className="py-2.5 pr-4 text-ink-muted">{s.place.kind}</td>
                    <td className="py-2.5 font-semibold text-ink">{s.scanCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
