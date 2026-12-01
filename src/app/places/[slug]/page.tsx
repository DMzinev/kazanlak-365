import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { toPlaceDTO } from "@/lib/place-mapper";
import { PlaceDetailClient } from "@/components/PlaceDetailClient";

export const dynamic = "force-dynamic";

export default async function PlaceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const stampParam = typeof sp.stamp === "string" ? sp.stamp : null;

  const place = await prisma.place.findUnique({
    where: { slug },
    include: {
      stamp: true,
      routeStops: {
        include: {
          route: {
            select: {
              id: true,
              slug: true,
              nameBg: true,
              nameEn: true,
              distanceKm: true,
              durationMin: true,
              isPublished: true,
            },
          },
        },
      },
    },
  });

  if (!place || !place.isPublished) {
    notFound();
  }

  const relatedRoutes = place.routeStops
    .filter((rs) => rs.route.isPublished)
    .map((rs) => rs.route);

  return (
    <PlaceDetailClient
      place={toPlaceDTO(place)}
      routes={relatedRoutes}
      initialStampToken={stampParam}
    />
  );
}
