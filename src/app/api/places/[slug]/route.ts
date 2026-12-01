import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toPlaceDTO } from "@/lib/place-mapper";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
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
              mode: true,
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
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const routes = place.routeStops
    .filter((rs) => rs.route.isPublished)
    .map((rs) => rs.route);

  return NextResponse.json({
    place: toPlaceDTO(place),
    routes,
  });
}
