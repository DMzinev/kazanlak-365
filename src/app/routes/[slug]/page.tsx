import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { toRouteDTO } from "@/lib/place-mapper";
import { RouteDetailClient } from "@/components/RouteDetailClient";

export const dynamic = "force-dynamic";

export default async function RouteDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const route = await prisma.route.findUnique({
    where: { slug },
    include: {
      stops: {
        include: { place: { include: { stamp: true } } },
        orderBy: { stopOrder: "asc" },
      },
    },
  });

  if (!route || !route.isPublished) {
    notFound();
  }

  return <RouteDetailClient route={toRouteDTO(route)} />;
}
