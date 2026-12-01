import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyStampToken } from "@/lib/stamps";

const VerifySchema = z.object({
  slug: z.string().min(1),
  token: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { valid: false, error: "Invalid request payload" },
        { status: 400 }
      );
    }

    const { slug, token } = parsed.data;
    const place = await prisma.place.findUnique({
      where: { slug },
      include: { stamp: true },
    });

    if (!place || !place.isPublished || !place.stamp || !place.stamp.active) {
      return NextResponse.json(
        { valid: false, error: "Stamp not available for this location" },
        { status: 404 }
      );
    }

    const isValid = verifyStampToken(
      place.stamp.code,
      place.stamp.tokenSecret,
      token
    );

    if (!isValid) {
      return NextResponse.json(
        { valid: false, error: "Invalid or expired QR token" },
        { status: 400 }
      );
    }

    const updatedStamp = await prisma.stamp.update({
      where: { id: place.stamp.id },
      data: { scanCount: { increment: 1 } },
    });

    return NextResponse.json({
      valid: true,
      stamp: {
        code: updatedStamp.code,
        placeSlug: place.slug,
        titleBg: updatedStamp.titleBg,
        titleEn: updatedStamp.titleEn,
        placeNameBg: place.nameBg,
        placeNameEn: place.nameEn,
        collectionGroup: updatedStamp.collectionGroup,
        badgeColor: updatedStamp.badgeColor,
      },
    });
  } catch (err) {
    console.error("Stamp verify error:", err);
    return NextResponse.json(
      { valid: false, error: "Verification failed" },
      { status: 500 }
    );
  }
}
