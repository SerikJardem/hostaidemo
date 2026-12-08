import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { fetchVisionFloor } from "@/lib/vision";
import type { FloorResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const EMPTY: FloorResponse = {
  venue_id: "",
  events: [],
  staff: [],
  pairs: { total: 0, offset: 0, limit: 8, items: [] },
};

export async function GET(req: Request) {
  const auth = await requireOwnerVenue(new URL(req.url).searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  if (!IS_LIVE) {
    return NextResponse.json({ ...EMPTY, venue_id: auth.venueId });
  }
  const floor = await fetchVisionFloor(auth.venueId);
  if (!floor) return NextResponse.json({ ...EMPTY, venue_id: auth.venueId });
  const body: FloorResponse = {
    venue_id: floor.venue_id,
    events: floor.events.map((event) => ({
      ...event,
      outcome: event.outcome as FloorResponse["events"][number]["outcome"],
      role: event.role === "employee" ? "employee" : "visitor",
    })),
    staff: floor.staff.map((person) => ({
      ...person,
      role: person.role === "employee" ? "employee" : "visitor",
    })),
    pairs: {
      total: floor.pairs.total,
      offset: floor.pairs.offset,
      limit: floor.pairs.limit,
      items: floor.pairs.items.map((pair) => ({
        pair_id: pair.pair_id,
        user_a: { ...pair.user_a, role: pair.user_a.role === "employee" ? "employee" : "visitor" },
        user_b: { ...pair.user_b, role: pair.user_b.role === "employee" ? "employee" : "visitor" },
      })),
    },
  };
  return NextResponse.json(body);
}
