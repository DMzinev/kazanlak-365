import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { buildStampUrl, createStampToken } from "@/lib/stamps";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") || "json";

  const place = await prisma.place.findUnique({
    where: { id },
    include: { stamp: true },
  });

  if (!place || !place.stamp) {
    return NextResponse.json({ error: "Place or stamp not found" }, { status: 404 });
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    req.nextUrl.origin;

  const token = createStampToken(place.stamp.code, place.stamp.tokenSecret);
  const scanUrl = buildStampUrl(origin, place.slug, token);

  if (format === "png") {
    const buffer = await QRCode.toBuffer(scanUrl, {
      type: "png",
      width: 600,
      margin: 2,
      color: { dark: "#1F1B18", light: "#FAF7F2" },
    });
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${place.slug}-qr.png"`,
      },
    });
  }

  if (format === "svg") {
    const svg = await QRCode.toString(scanUrl, {
      type: "svg",
      width: 600,
      margin: 2,
      color: { dark: "#1F1B18", light: "#FAF7F2" },
    });
    return new NextResponse(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Content-Disposition": `attachment; filename="${place.slug}-qr.svg"`,
      },
    });
  }

  const dataUrl = await QRCode.toDataURL(scanUrl, {
    width: 400,
    margin: 2,
    color: { dark: "#1F1B18", light: "#FAF7F2" },
  });

  return NextResponse.json({
    placeId: place.id,
    slug: place.slug,
    stampCode: place.stamp.code,
    token,
    scanUrl,
    dataUrl,
  });
}
