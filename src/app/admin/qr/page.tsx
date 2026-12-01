import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDTO } from "@/lib/place-mapper";
import { AdminShell } from "@/components/AdminShell";
import { AdminQrClient } from "@/components/AdminQrClient";

export const dynamic = "force-dynamic";

export default async function AdminQrPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const places = await prisma.place.findMany({
    include: { stamp: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return (
    <AdminShell email={session.email}>
      <AdminQrClient places={places.map(toPlaceDTO)} />
    </AdminShell>
  );
}
