import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [landmarks, events, producers, routes] = await Promise.all([
      prisma.place.count({ where: { kind: "landmark", isPublished: true } }),
      prisma.place.count({ where: { kind: "event", isPublished: true } }),
      prisma.place.count({ where: { kind: "producer", isPublished: true } }),
      prisma.route.count({ where: { isPublished: true } }),
    ]);

    return NextResponse.json({
      ok: true,
      region: "Kazanlak Municipality",
      counts: { landmarks, events, producers, routes },
    });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 500 });
  }
}
