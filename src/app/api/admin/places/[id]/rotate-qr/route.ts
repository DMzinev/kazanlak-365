import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const stamp = await prisma.stamp.findUnique({ where: { placeId: id } });
  if (!stamp) {
    return NextResponse.json({ error: "Stamp not found for this place" }, { status: 404 });
  }

  await prisma.stamp.update({
    where: { id: stamp.id },
    data: { tokenSecret: crypto.randomBytes(16).toString("hex") },
  });

  return NextResponse.json({ ok: true });
}
