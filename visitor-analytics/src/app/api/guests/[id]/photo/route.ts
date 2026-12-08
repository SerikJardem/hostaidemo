import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { fetchVisionFace } from "@/lib/vision";
import { db } from "@/lib/db";
import { readFile } from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireOwnerVenue(new URL(req.url).searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const { venueId } = auth;

  if (IS_LIVE) {
    const face = await fetchVisionFace(venueId, id);
    if (!face) return new NextResponse(null, { status: 404 });
    return new NextResponse(new Uint8Array(face.bytes), {
      status: 200,
      headers: {
        "Content-Type": face.contentType,
        "Cache-Control": "private, max-age=60",
      },
    });
  }

  const guest = await db.guest.findUnique({ where: { id } });
  if (!guest || guest.venueId !== venueId || !guest.photoUrl) {
    return new NextResponse(null, { status: 404 });
  }
  if (guest.photoUrl.startsWith("http")) {
    return NextResponse.redirect(guest.photoUrl);
  }
  const rel = guest.photoUrl.replace(/^\//, "");
  try {
    const file = await readFile(path.join(process.cwd(), "public", rel));
    return new NextResponse(file, {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
