import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { demoGuestImageResponse } from "@/lib/demo-photo";
import { demoGuestIdFromEvent } from "@/lib/demo-floor";
import { fetchVisionFloorEvent } from "@/lib/vision";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ eventId: string }> },
) {
  const { eventId } = await params;
  const auth = await requireOwnerVenue(new URL(req.url).searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  if (!IS_LIVE) {
    const guestId = demoGuestIdFromEvent(eventId);
    if (!guestId) return new NextResponse(null, { status: 404 });
    const image = await demoGuestImageResponse(auth.venueId, guestId);
    return image ?? new NextResponse(null, { status: 404 });
  }
  const image = await fetchVisionFloorEvent(auth.venueId, eventId);
  if (!image) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(image.bytes), {
    status: 200,
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
