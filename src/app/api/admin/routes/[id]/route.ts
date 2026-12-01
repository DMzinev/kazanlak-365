import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { toRouteDTO } from "@/lib/place-mapper";

const UpdateRouteSchema = z.object({
  nameBg: z.string().min(2).optional(),
  nameEn: z.string().min(2).optional(),
  descBg: z.string().min(4).optional(),
  descEn: z.string().min(4).optional(),
  bestTimeBg: z.string().min(2).optional(),
  bestTimeEn: z.string().min(2).optional(),
  mode: z.enum(["walking", "cycling", "driving"]).optional(),
  difficulty: z.enum(["easy", "moderate", "hard"]).optional(),
  distanceKm: z.number().positive().optional(),
  durationMin: z.number().int().positive().optional(),
  stopPlaceIds: z.array(z.string()).min(2).optional(),
  isPublished: z.boolean().optional(),
});

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const parsed = UpdateRouteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid route payload" }, { status: 400 });
    }

    const d = parsed.data;
    let pathGeoJson: string | undefined;

    if (d.stopPlaceIds) {
      const stopPlaces = await prisma.place.findMany({
        where: { id: { in: d.stopPlaceIds } },
      });
      const placeMap = new Map(stopPlaces.map((p) => [p.id, p]));
      const coords: [number, number][] = [];
      for (const pid of d.stopPlaceIds) {
        const p = placeMap.get(pid);
        if (p) coords.push([p.lat, p.lng]);
      }
      pathGeoJson = JSON.stringify(coords);

      await prisma.routeStop.deleteMany({ where: { routeId: id } });
      for (let i = 0; i < d.stopPlaceIds.length; i++) {
        await prisma.routeStop.create({
          data: {
            routeId: id,
            placeId: d.stopPlaceIds[i],
            stopOrder: i + 1,
          },
        });
      }
    }

    const updated = await prisma.route.update({
      where: { id },
      data: {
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
        isPublished: d.isPublished,
        pathGeoJson,
      },
      include: {
        stops: {
          include: { place: { include: { stamp: true } } },
          orderBy: { stopOrder: "asc" },
        },
      },
    });

    return NextResponse.json({ route: toRouteDTO(updated) });
  } catch (err) {
    console.error("Update route error:", err);
    return NextResponse.json({ error: "Could not update route" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    await prisma.route.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Route not found" }, { status: 404 });
  }
}
