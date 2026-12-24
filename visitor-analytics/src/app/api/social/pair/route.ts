import { NextResponse } from "next/server";
import { buildPairInsight, isoToDates, socialOptionsForVenue } from "@/lib/analytics";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { loadLiveVenue } from "@/lib/live-data";
import { loadVenueData } from "@/lib/venue-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const a = searchParams.get("a");
  const b = searchParams.get("b");
  const lang = (searchParams.get("lang") === "en" ? "en" : "ru") as "ru" | "en";
  if (!from || !to || !a || !b) {
    return NextResponse.json({ error: "from, to, a, b are required" }, { status: 400 });
  }

  const auth = await requireOwnerVenue(searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const { venueId } = auth;

  const [fromD, toD] = isoToDates(from, to);
  const bundle = IS_LIVE
    ? await loadLiveVenue(venueId)
    : await loadVenueData(venueId, new Date(0), toD);

  const ga = bundle.guests.get(a);
  const gb = bundle.guests.get(b);
  if (!ga || !gb || ga.venueId !== venueId || gb.venueId !== venueId) {
    return NextResponse.json({ error: "Посетители не найдены" }, { status: 404 });
  }

  const aAll = bundle.visits.filter((v) => v.guestId === a);
  const bAll = bundle.visits.filter((v) => v.guestId === b);
  const aWin = aAll.filter((v) => v.enteredAt >= fromD && v.enteredAt <= toD);
  const bWin = bAll.filter((v) => v.enteredAt >= fromD && v.enteredAt <= toD);

  const pairOpts = socialOptionsForVenue(bundle.venue.productLine, venueId);
  const insight = buildPairInsight(
    ga,
    gb,
    aAll,
    bAll,
    aWin,
    bWin,
    from,
    to,
    bundle.venue.name,
    lang,
    pairOpts,
  );

  if (!insight) {
    return NextResponse.json(
      {
        error:
          lang === "en"
            ? "Not enough overlaps for the selected guests"
            : "По выбранным посетителям недостаточно совпадений",
      },
      { status: 404 },
    );
  }
  return NextResponse.json(insight);
}
