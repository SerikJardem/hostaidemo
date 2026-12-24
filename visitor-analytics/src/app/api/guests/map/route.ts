import { NextResponse } from "next/server";
import { isoToDates, isNewVisitor, segmentOf, visitDayCounts } from "@/lib/analytics";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { loadLiveVenue } from "@/lib/live-data";
import { loadVenueData } from "@/lib/venue-data";
import type { GuestMapPoint } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (!from || !to) {
    return NextResponse.json({ error: "Параметры from, to обязательны" }, { status: 400 });
  }

  const auth = await requireOwnerVenue(searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const { venueId } = auth;

  const [fromD, toD] = isoToDates(from, to);
  const bundle = IS_LIVE
    ? await loadLiveVenue(venueId)
    : await loadVenueData(venueId, new Date(0), toD);

  const periodVisits = bundle.visits.filter((v) => v.enteredAt >= fromD && v.enteredAt <= toD);
  const periodCount = visitDayCounts(periodVisits);
  const totalCount = visitDayCounts(bundle.visits);
  const lastVisit = new Map<string, Date>();
  const firstAll = new Map<string, Date>();
  for (const v of bundle.visits) {
    if (v.enteredAt >= fromD && v.enteredAt <= toD) {
      const cur = lastVisit.get(v.guestId);
      if (!cur || v.enteredAt > cur) lastVisit.set(v.guestId, v.enteredAt);
    }
    const f = firstAll.get(v.guestId);
    if (!f || v.enteredAt < f) firstAll.set(v.guestId, v.enteredAt);
  }

  const points: GuestMapPoint[] = [...bundle.guests.values()]
    .filter((g) => !g.isEmployee && totalCount.has(g.id))
    .map((g) => {
      const vc = periodCount.get(g.id) ?? 0;
      const total = totalCount.get(g.id) ?? 0;
      const first = firstAll.get(g.id) ?? g.firstSeenAt;
      return {
        id: g.id,
        refCode: g.refCode,
        name: g.name,
        photoUrl: g.photoUrl,
        visitCount: vc,
        totalVisitCount: total,
        lastVisit: lastVisit.get(g.id)?.toISOString() ?? null,
        firstSeenAt: first.toISOString(),
        isNew: isNewVisitor(first, toD),
        segment: segmentOf(first, total, fromD, toD),
      };
    });

  return NextResponse.json({ points, range: { from, to } });
}
