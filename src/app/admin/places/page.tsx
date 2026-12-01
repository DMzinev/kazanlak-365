import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDTO } from "@/lib/place-mapper";
import { AdminShell } from "@/components/AdminShell";
import { AdminPlacesClient } from "@/components/AdminPlacesClient";

export const dynamic = "force-dynamic";

export default async function AdminPlacesPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const places = await prisma.place.findMany({
    include: { stamp: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return (
    <AdminShell email={session.email}>
      <AdminPlacesClient initialPlaces={places.map(toPlaceDTO)} />
    </AdminShell>
  );
}
