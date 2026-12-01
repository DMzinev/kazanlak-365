import { prisma } from "@/lib/prisma";
import { toRouteDTO } from "@/lib/place-mapper";
import { RoutesListClient } from "@/components/RoutesListClient";

export const dynamic = "force-dynamic";

export default async function RoutesPage() {
  const routes = await prisma.route.findMany({
    where: { isPublished: true },
    include: {
      stops: {
        include: { place: { include: { stamp: true } } },
        orderBy: { stopOrder: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return <RoutesListClient routes={routes.map(toRouteDTO)} />;
}
