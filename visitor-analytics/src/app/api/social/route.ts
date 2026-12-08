import { NextResponse } from "next/server";
import { buildSocial, isoToDates, socialOptionsForVenue } from "@/lib/analytics";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { previousRange } from "@/lib/date";
import { loadVenueData } from "@/lib/venue-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const lang = (searchParams.get("lang") === "en" ? "en" : "ru") as "ru" | "en";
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
  const pairOpts = socialOptionsForVenue(bundle.venue.productLine, venueId);
  const result = buildSocial(
    bundle.visits,
    bundle.guests,
    from,
    to,
    bundle.visits,
    lang,
    pairOpts,
  );
  return NextResponse.json(result);
}
