import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toPlaceDTO } from "@/lib/place-mapper";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const season = searchParams.get("season");
  const q = searchParams.get("q")?.trim().toLowerCase();

  const places = await prisma.place.findMany({
    where: {
      isPublished: true,
      ...(kind && kind !== "all" ? { kind } : {}),
    },
    include: { stamp: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  let mapped = places.map(toPlaceDTO);

  if (season && season !== "all") {
    mapped = mapped.filter(
      (p) => p.bestSeasons.includes(season as never) || p.bestSeasons.includes("year_round")
    );
  }

  if (q) {
    mapped = mapped.filter(
      (p) =>
        p.nameBg.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.shortDescBg.toLowerCase().includes(q) ||
        p.shortDescEn.toLowerCase().includes(q) ||
        p.addressBg.toLowerCase().includes(q) ||
        p.addressEn.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ places: mapped });
}
