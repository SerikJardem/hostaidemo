import { NextResponse } from "next/server";
import { isoToDates, listChurnRisk } from "@/lib/analytics";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { previousRange } from "@/lib/date";
import { loadVenueData } from "@/lib/venue-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const limit = Math.min(12, Math.max(3, Number(searchParams.get("limit") ?? 8)));
  if (!from || !to) {
    return NextResponse.json({ error: "from, to are required" }, { status: 400 });
  }

  const auth = await requireOwnerVenue(searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const { venueId } = auth;

  const prev = previousRange(from, to);
  const [prevFrom] = isoToDates(prev.from, prev.to);
  const [, toD] = isoToDates(from, to);
  const bundle = await loadVenueData(venueId, prevFrom, toD);
  const guests = listChurnRisk(bundle.visits, bundle.guests, toD, limit);
  return NextResponse.json({ guests, range: { from, to } });
}
