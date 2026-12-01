import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { toRouteDTO } from "@/lib/place-mapper";

const RouteSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  nameBg: z.string().min(2),
  nameEn: z.string().min(2),
  descBg: z.string().min(4),
  descEn: z.string().min(4),
  bestTimeBg: z.string().min(2),
  bestTimeEn: z.string().min(2),
  mode: z.enum(["walking", "cycling", "driving"]),
  difficulty: z.enum(["easy", "moderate", "hard"]),
  distanceKm: z.number().positive(),
  durationMin: z.number().int().positive(),
  stopPlaceIds: z.array(z.string()).min(2),
  isPublished: z.boolean().default(true),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const routes = await prisma.route.findMany({
    include: {
      stops: {
        include: { place: { include: { stamp: true } } },
        orderBy: { stopOrder: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ routes: routes.map(toRouteDTO) });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = RouteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid route data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const stopPlaces = await prisma.place.findMany({
      where: { id: { in: d.stopPlaceIds } },
    });
    const placeMap = new Map(stopPlaces.map((p) => [p.id, p]));
    const pathCoords: [number, number][] = [];
    for (const pid of d.stopPlaceIds) {
      const p = placeMap.get(pid);
      if (p) pathCoords.push([p.lat, p.lng]);
    }

    if (pathCoords.length < 2) {
      return NextResponse.json({ error: "At least 2 valid Kazanlak stops are required" }, { status: 400 });
    }

    const created = await prisma.route.create({
      data: {
        slug: d.slug,
        nameBg: d.nameBg,
        nameEn: d.nameEn,
        descBg: d.descBg,
        descEn: d.descEn,
        bestTimeBg: d.bestTimeBg,
        bestTimeEn: d.bestTimeEn,
        mode: d.mode,
        difficulty: d.difficulty,
        distanceKm: d.distanceKm,
        durationMin: d.durationMin,
        pathGeoJson: JSON.stringify(pathCoords),
        isPublished: d.isPublished,
        stops: {
          create: d.stopPlaceIds.map((placeId, index) => ({
            placeId,
            stopOrder: index + 1,
          })),
        },
      },
      include: {
        stops: {
          include: { place: { include: { stamp: true } } },
          orderBy: { stopOrder: "asc" },
        },
      },
    });

    return NextResponse.json({ route: toRouteDTO(created) }, { status: 201 });
  } catch (err) {
    console.error("Create route error:", err);
    return NextResponse.json({ error: "Could not create route" }, { status: 400 });
  }
}
