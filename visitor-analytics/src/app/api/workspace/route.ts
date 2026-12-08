import { NextResponse } from "next/server";
import { IS_LIVE } from "@/lib/config";
import { getSession } from "@/lib/session";
import { listDemoVenues } from "@/lib/venue-data";
import { loadLiveVenueMeta, warmLiveVenueExport } from "@/lib/live-data";

export const dynamic = "force-dynamic";

export async function GET() {
  if (IS_LIVE) {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    // Fast path: venue meta only. Do not block login on the heavy Vision export.
    const live = await loadLiveVenueMeta(session.venueId);
    // Warm shared ~180d export (90d + previous window) for Overview / Guests / Social.
    warmLiveVenueExport(session.venueId);
    return NextResponse.json({
      venues: [live.venue],
      defaultVenueId: live.venue.id,
      owner: { email: session.email, name: session.name },
      mode: "live",
      mapped: live.mapped,
    });
  }

  const venues = await listDemoVenues();
  if (venues.length === 0) {
    return NextResponse.json({ error: "Заведения не найдены" }, { status: 404 });
  }
  return NextResponse.json({
    venues,
    defaultVenueId: venues[0].id,
    mode: "demo",
  });
}
