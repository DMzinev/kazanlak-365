import { prisma } from "@/lib/prisma";
import { toPlaceDTO } from "@/lib/place-mapper";
import { DiscoverClient } from "@/components/DiscoverClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const places = await prisma.place.findMany({
    where: { isPublished: true },
    include: { stamp: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return <DiscoverClient places={places.map(toPlaceDTO)} />;
}
