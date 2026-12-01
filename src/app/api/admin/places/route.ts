import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { isInsideKazanlakRegion, KAZANLAK_BOUNDS } from "@/lib/kazanlak-bounds";
import { toPlaceDTO } from "@/lib/place-mapper";

const PlaceBodySchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only"),
  kind: z.enum(["landmark", "event", "producer"]),
  subtype: z.string().min(1).default("landmark"),
  nameBg: z.string().min(2),
  nameEn: z.string().min(2),
  shortDescBg: z.string().min(4),
  shortDescEn: z.string().min(4),
  fullDescBg: z.string().min(4),
  fullDescEn: z.string().min(4),
  bestTimeBg: z.string().min(2),
  bestTimeEn: z.string().min(2),
  bestSeasons: z.array(z.string()).min(1).default(["year_round"]),
  eventDateRangeBg: z.string().nullable().optional(),
  eventDateRangeEn: z.string().nullable().optional(),
  lat: z.number(),
  lng: z.number(),
  addressBg: z.string().min(2),
  addressEn: z.string().min(2),
  workingHoursBg: z.string().min(1),
  workingHoursEn: z.string().min(1),
  contactUrl: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  imageUrl: z.string().min(1).default("/images/cover-museum.svg"),
  isPublished: z.boolean().default(true),
  sortOrder: z.number().int().default(100),
  createStamp: z.boolean().default(true),
  stampCode: z.string().optional(),
  stampTitleBg: z.string().optional(),
  stampTitleEn: z.string().optional(),
  collectionGroup: z
    .enum(["thracian", "roses", "culture", "nature", "events", "producers"])
    .optional(),
  badgeColor: z.string().optional(),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const places = await prisma.place.findMany({
    include: { stamp: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ places: places.map(toPlaceDTO) });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = PlaceBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation error" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (!isInsideKazanlakRegion(data.lat, data.lng)) {
      return NextResponse.json(
        {
          error: `Coordinates must be inside Kazanlak Municipality (${KAZANLAK_BOUNDS.south}..${KAZANLAK_BOUNDS.north} N, ${KAZANLAK_BOUNDS.west}..${KAZANLAK_BOUNDS.east} E).`,
        },
        { status: 400 }
      );
    }

    const defaultGroup =
      data.kind === "event"
        ? "events"
        : data.kind === "producer"
        ? "producers"
        : "culture";

    const created = await prisma.place.create({
      data: {
        slug: data.slug,
        kind: data.kind,
        subtype: data.subtype,
        nameBg: data.nameBg,
        nameEn: data.nameEn,
        shortDescBg: data.shortDescBg,
        shortDescEn: data.shortDescEn,
        fullDescBg: data.fullDescBg,
        fullDescEn: data.fullDescEn,
        bestTimeBg: data.bestTimeBg,
        bestTimeEn: data.bestTimeEn,
        bestSeasonsJson: JSON.stringify(data.bestSeasons),
        eventDateRangeBg: data.eventDateRangeBg || null,
        eventDateRangeEn: data.eventDateRangeEn || null,
        lat: data.lat,
        lng: data.lng,
        addressBg: data.addressBg,
        addressEn: data.addressEn,
        workingHoursBg: data.workingHoursBg,
        workingHoursEn: data.workingHoursEn,
        contactUrl: data.contactUrl || null,
        phone: data.phone || null,
        imageUrl: data.imageUrl,
        isPublished: data.isPublished,
        sortOrder: data.sortOrder,
        ...(data.createStamp
          ? {
              stamp: {
                create: {
                  code:
                    data.stampCode?.trim().toUpperCase() ||
                    `KZ-${data.slug.slice(0, 8).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
                  tokenSecret: crypto.randomBytes(16).toString("hex"),
                  titleBg: data.stampTitleBg || data.nameBg,
                  titleEn: data.stampTitleEn || data.nameEn,
                  collectionGroup: data.collectionGroup || defaultGroup,
                  badgeColor: data.badgeColor || "#9E2A45",
                  active: true,
                },
              },
            }
          : {}),
      },
      include: { stamp: true },
    });

    return NextResponse.json({ place: toPlaceDTO(created) }, { status: 201 });
  } catch (err) {
    console.error("Admin create place error:", err);
    return NextResponse.json({ error: "Could not create place (check unique slug/code)" }, { status: 400 });
  }
}
