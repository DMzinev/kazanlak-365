import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toRouteDTO } from "@/lib/place-mapper";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const route = await prisma.route.findUnique({
    where: { slug },
    include: {
      stops: {
        include: {
          place: {
            include: { stamp: true },
          },
        },
        orderBy: { stopOrder: "asc" },
      },
    },
  });

  if (!route || !route.isPublished) {
    return NextResponse.json({ error: "Route not found" }, { status: 404 });
  }

  return NextResponse.json({ route: toRouteDTO(route) });
}
