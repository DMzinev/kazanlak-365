import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { isInsideKazanlakRegion, KAZANLAK_BOUNDS } from "@/lib/kazanlak-bounds";
import { toPlaceDTO } from "@/lib/place-mapper";

const UpdatePlaceSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  kind: z.enum(["landmark", "event", "producer"]).optional(),
  subtype: z.string().min(1).optional(),
  nameBg: z.string().min(2).optional(),
  nameEn: z.string().min(2).optional(),
  shortDescBg: z.string().min(4).optional(),
  shortDescEn: z.string().min(4).optional(),
  fullDescBg: z.string().min(4).optional(),
  fullDescEn: z.string().min(4).optional(),
  bestTimeBg: z.string().min(2).optional(),
  bestTimeEn: z.string().min(2).optional(),
  bestSeasons: z.array(z.string()).min(1).optional(),
  eventDateRangeBg: z.string().nullable().optional(),
  eventDateRangeEn: z.string().nullable().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  addressBg: z.string().min(2).optional(),
  addressEn: z.string().min(2).optional(),
  workingHoursBg: z.string().min(1).optional(),
  workingHoursEn: z.string().min(1).optional(),
  contactUrl: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  imageUrl: z.string().min(1).optional(),
  isPublished: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  stampTitleBg: z.string().optional(),
  stampTitleEn: z.string().optional(),
  collectionGroup: z
    .enum(["thracian", "roses", "culture", "nature", "events", "producers"])
    .optional(),
  badgeColor: z.string().optional(),
  stampActive: z.boolean().optional(),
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
  const existing = await prisma.place.findUnique({
    where: { id },
    include: { stamp: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Place not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = UpdatePlaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation error" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const nextLat = d.lat ?? existing.lat;
    const nextLng = d.lng ?? existing.lng;
    if (!isInsideKazanlakRegion(nextLat, nextLng)) {
      return NextResponse.json(
        {
          error: `Coordinates must be inside Kazanlak Municipality (${KAZANLAK_BOUNDS.south}..${KAZANLAK_BOUNDS.north} N, ${KAZANLAK_BOUNDS.west}..${KAZANLAK_BOUNDS.east} E).`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.place.update({
      where: { id },
      data: {
        slug: d.slug,
        kind: d.kind,
        subtype: d.subtype,
        nameBg: d.nameBg,
        nameEn: d.nameEn,
        shortDescBg: d.shortDescBg,
        shortDescEn: d.shortDescEn,
        fullDescBg: d.fullDescBg,
        fullDescEn: d.fullDescEn,
        bestTimeBg: d.bestTimeBg,
        bestTimeEn: d.bestTimeEn,
        bestSeasonsJson: d.bestSeasons ? JSON.stringify(d.bestSeasons) : undefined,
        eventDateRangeBg: d.eventDateRangeBg,
        eventDateRangeEn: d.eventDateRangeEn,
        lat: nextLat,
        lng: nextLng,
        addressBg: d.addressBg,
        addressEn: d.addressEn,
        workingHoursBg: d.workingHoursBg,
        workingHoursEn: d.workingHoursEn,
        contactUrl: d.contactUrl,
        phone: d.phone,
        imageUrl: d.imageUrl,
        isPublished: d.isPublished,
        sortOrder: d.sortOrder,
      },
      include: { stamp: true },
    });

    if (
      existing.stamp &&
      (d.stampTitleBg ||
        d.stampTitleEn ||
        d.collectionGroup ||
        d.badgeColor ||
        typeof d.stampActive === "boolean")
    ) {
      await prisma.stamp.update({
        where: { id: existing.stamp.id },
        data: {
          titleBg: d.stampTitleBg,
          titleEn: d.stampTitleEn,
          collectionGroup: d.collectionGroup,
          badgeColor: d.badgeColor,
          active: d.stampActive,
        },
      });
    } else if (!existing.stamp && d.stampTitleBg) {
      await prisma.stamp.create({
        data: {
          placeId: id,
          code: `KZ-${updated.slug.slice(0, 8).toUpperCase()}`,
          tokenSecret: crypto.randomBytes(16).toString("hex"),
          titleBg: d.stampTitleBg,
          titleEn: d.stampTitleEn || updated.nameEn,
          collectionGroup: d.collectionGroup || "culture",
          badgeColor: d.badgeColor || "#9E2A45",
        },
      });
    }

    const reloaded = await prisma.place.findUniqueOrThrow({
      where: { id },
      include: { stamp: true },
    });
    return NextResponse.json({ place: toPlaceDTO(reloaded) });
  } catch (err) {
    console.error("Update place error:", err);
    return NextResponse.json({ error: "Could not update place" }, { status: 400 });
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
    await prisma.place.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Place not found" }, { status: 404 });
  }
}
