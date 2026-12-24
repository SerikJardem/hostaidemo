import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { db } from "@/lib/db";
import { buildDemoFloor } from "@/lib/demo-floor";
import { fetchVisionFloor } from "@/lib/vision";
import type { FloorResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const PAIR_PAGE = 8;

const EMPTY: FloorResponse = {
  venue_id: "",
  events: [],
  staff: [],
  pairs: { total: 0, offset: 0, limit: PAIR_PAGE, items: [] },
};

function pairOffset(req: Request): number {
  const raw = Number(new URL(req.url).searchParams.get("offset"));
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(Math.floor(raw), 10_000);
}

export async function GET(req: Request) {
  const auth = await requireOwnerVenue(new URL(req.url).searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const offset = pairOffset(req);
  if (!IS_LIVE) {
    const guests = await db.guest.findMany({ where: { venueId: auth.venueId } });
    const visits = await db.visit.findMany({
      where: { venueId: auth.venueId },
      orderBy: { enteredAt: "desc" },
      take: 24,
    });
    return NextResponse.json(
      buildDemoFloor(
        auth.venueId,
        guests.map((g) => ({
          id: g.id,
          name: g.name,
          refCode: g.refCode,
          photoUrl: g.photoUrl,
          isEmployee: g.isEmployee,
        })),
        visits.map((v) => ({ id: v.id, guestId: v.guestId, enteredAt: v.enteredAt })),
        offset,
        PAIR_PAGE,
      ),
    );
  }
  const floor = await fetchVisionFloor(auth.venueId, { limit: PAIR_PAGE, offset });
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
