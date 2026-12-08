import { NextResponse } from "next/server";
import { IS_LIVE } from "./config";
import { getSession, type OwnerSession } from "./session";

/** In live mode, require a valid owner session and return its venueId. */
export async function requireOwnerVenue(
  requestedVenueId?: string | null,
): Promise<{ session: OwnerSession; venueId: string } | NextResponse> {
  if (!IS_LIVE) {
    if (!requestedVenueId) {
      return NextResponse.json({ error: "venueId required" }, { status: 400 });
    }
    return {
      session: { email: "demo", venueId: requestedVenueId, name: "Demo", exp: 0 },
      venueId: requestedVenueId,
    };
  }
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return { session, venueId: session.venueId };
}
