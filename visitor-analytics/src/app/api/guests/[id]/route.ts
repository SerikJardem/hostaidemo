import { NextResponse } from "next/server";
import { buildGuestProfile, isoToDates } from "@/lib/analytics";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { loadLiveVenue } from "@/lib/live-data";
import { loadVenueData } from "@/lib/venue-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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

  const [fromD, toD] = isoToDates(from, to);

  // Load full history for profile cadence (live: no since filter).
  const bundle = IS_LIVE
    ? await loadLiveVenue(venueId)
    : await loadVenueData(venueId, new Date(0), toD);

  const guest = bundle.guests.get(id);
  if (!guest || guest.venueId !== venueId) {
    return NextResponse.json(
      { error: lang === "en" ? "Guest not found" : "Посетитель не найден" },
      { status: 404 },
    );
  }

  const allVisits = bundle.visits.filter((v) => v.guestId === id);
  const windowVisitRows = allVisits.filter((v) => v.enteredAt >= fromD && v.enteredAt <= toD);
  const profile = buildGuestProfile(
    guest,
    bundle.venue.name,
    windowVisitRows,
    allVisits,
    from,
    to,
    lang,
  );
  return NextResponse.json(profile);
}
