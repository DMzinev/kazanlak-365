import { prisma } from "@/lib/prisma";
import { toPlaceDTO, toRouteDTO } from "@/lib/place-mapper";
import { MapExplorerClient } from "@/components/MapExplorerClient";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const [places, routes] = await Promise.all([
    prisma.place.findMany({
      where: { isPublished: true },
      include: { stamp: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.route.findMany({
      where: { isPublished: true },
      include: {
        stops: {
          include: { place: { include: { stamp: true } } },
          orderBy: { stopOrder: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return (
    <MapExplorerClient
      places={places.map(toPlaceDTO)}
      routes={routes.map(toRouteDTO)}
    />
  );
}
