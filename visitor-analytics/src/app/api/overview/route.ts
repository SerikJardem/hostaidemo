import { NextResponse } from "next/server";
import { buildOverview, isoToDates } from "@/lib/analytics";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { previousRange } from "@/lib/date";
import { loadVenueData } from "@/lib/venue-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const lang = (searchParams.get("lang") === "en" ? "en" : "ru") as "ru" | "en";
  const granParam = searchParams.get("granularity");
  const granularity = granParam === "hour" || granParam === "day" || granParam === "week" ? granParam : undefined;
  if (!from || !to) {
    return NextResponse.json({ error: "from, to are required" }, { status: 400 });
  }

  const auth = await requireOwnerVenue(searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const { venueId } = auth;

  // Load current window + the equal-length previous window (7d→prior 7d, 30d→prior 30d, …).
  const prev = previousRange(from, to);
  const [prevFrom] = isoToDates(prev.from, prev.to);
  const [, toD] = isoToDates(from, to);

  try {
    const bundle = await loadVenueData(venueId, prevFrom, toD);
    if (!bundle.mapped) {
      const empty = buildOverview([], new Map(), from, to, [], lang, granularity);
      return NextResponse.json({ ...empty, emptyReason: "unmapped" });
    }
    if (bundle.visits.length === 0 && bundle.guests.size === 0) {
      const empty = buildOverview([], bundle.guests, from, to, [], lang, granularity);
      return NextResponse.json({ ...empty, emptyReason: "no_visits" });
    }
    const result = buildOverview(bundle.visits, bundle.guests, from, to, bundle.visits, lang, granularity);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "load failed";
    if (msg === "venue_not_found") {
      return NextResponse.json({ error: "venue not found" }, { status: 404 });
    }
    console.error("overview failed", err);
    return NextResponse.json({ error: "overview failed" }, { status: 500 });
  }
}
