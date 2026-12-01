import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toRouteDTO } from "@/lib/place-mapper";

export async function GET() {
  const routes = await prisma.route.findMany({
    where: { isPublished: true },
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
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ routes: routes.map(toRouteDTO) });
}
