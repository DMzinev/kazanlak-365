import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [landmarks, events, producers, routes, stamps] = await Promise.all([
    prisma.place.count({ where: { kind: "landmark" } }),
    prisma.place.count({ where: { kind: "event" } }),
    prisma.place.count({ where: { kind: "producer" } }),
    prisma.route.count(),
    prisma.stamp.findMany({
      include: {
        place: {
          select: { id: true, slug: true, nameBg: true, nameEn: true, kind: true },
        },
      },
      orderBy: { scanCount: "desc" },
    }),
  ]);

  const totalScans = stamps.reduce((sum, s) => sum + s.scanCount, 0);

  return NextResponse.json({
    counts: { landmarks, events, producers, routes, totalScans },
    topStamps: stamps.slice(0, 8).map((s) => ({
      id: s.id,
      code: s.code,
      titleBg: s.titleBg,
      titleEn: s.titleEn,
      scanCount: s.scanCount,
      place: s.place,
    })),
  });
}
