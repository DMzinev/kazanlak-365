import { prisma } from "@/lib/prisma";
import { toPlaceDTO } from "@/lib/place-mapper";
import { PassportClient } from "@/components/PassportClient";

export const dynamic = "force-dynamic";

export default async function PassportPage() {
  const places = await prisma.place.findMany({
    where: { isPublished: true },
    include: { stamp: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return <PassportClient places={places.map(toPlaceDTO)} />;
}
