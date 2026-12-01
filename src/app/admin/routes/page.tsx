import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDTO, toRouteDTO } from "@/lib/place-mapper";
import { AdminShell } from "@/components/AdminShell";
import { AdminRoutesClient } from "@/components/AdminRoutesClient";

export const dynamic = "force-dynamic";

export default async function AdminRoutesPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [routes, places] = await Promise.all([
    prisma.route.findMany({
      include: {
        stops: {
          include: { place: { include: { stamp: true } } },
          orderBy: { stopOrder: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.place.findMany({
      include: { stamp: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  return (
    <AdminShell email={session.email}>
      <AdminRoutesClient
        initialRoutes={routes.map(toRouteDTO)}
        places={places.map(toPlaceDTO)}
      />
    </AdminShell>
  );
}
