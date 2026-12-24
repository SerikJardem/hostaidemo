import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { demoGuestImageResponse } from "@/lib/demo-photo";
import { fetchVisionFace } from "@/lib/vision";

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

  const image = await demoGuestImageResponse(venueId, id);
  return image ?? new NextResponse(null, { status: 404 });
}
