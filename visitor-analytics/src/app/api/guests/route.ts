import { NextResponse } from "next/server";
import {
  aggregateGuestDemographics,
  isoToDates,
  isNewVisitor,
  socialOptionsForVenue,
  visitDayCounts,
  type VisitRow,
} from "@/lib/analytics";
import { requireOwnerVenue } from "@/lib/auth-guard";
import {
  buildGuestSocialIndex,
  computeGuestTags,
  guestMatchesFilter,
  GUEST_LIST_FILTERS,
  type GuestSocialFlags,
} from "@/lib/guest-tags";
import { loadVenueData } from "@/lib/venue-data";
import type { GuestListFilter, GuestListRow, GuestsResponse, GuestSort } from "@/lib/types";

export const dynamic = "force-dynamic";

const SORTS: GuestSort[] = ["visits_desc", "visits_asc", "last_visit_desc", "last_visit_asc"];
const EMPTY_SOCIAL: GuestSocialFlags = {
  pair: false,
  family: false,
  company: false,
  colleagues: false,
};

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

  const sortRaw = searchParams.get("sort") ?? "visits_desc";
  const sort: GuestSort = SORTS.includes(sortRaw as GuestSort) ? (sortRaw as GuestSort) : "visits_desc";
  const filterRaw = searchParams.get("filter") ?? "all";
  const filter: GuestListFilter = GUEST_LIST_FILTERS.includes(filterRaw as GuestListFilter)
    ? (filterRaw as GuestListFilter)
    : "all";
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") ?? 12) || 12));

  const [fromD, toD] = isoToDates(from, to);
  const bundle = await loadVenueData(venueId, fromD, toD);

  const inWindow = bundle.visits.filter((v) => v.enteredAt >= fromD && v.enteredAt <= toD);
  const counts = visitDayCounts(inWindow);
  const lastVisit = new Map<string, Date>();
  const visitsByGuest = new Map<string, VisitRow[]>();
  for (const v of inWindow) {
    const list = visitsByGuest.get(v.guestId);
    if (list) list.push(v);
    else visitsByGuest.set(v.guestId, [v]);
    const cur = lastVisit.get(v.guestId);
    if (!cur || v.enteredAt > cur) lastVisit.set(v.guestId, v.enteredAt);
  }

  const pairOpts = socialOptionsForVenue(bundle.venue.productLine, venueId);
  const socialIndex = buildGuestSocialIndex(inWindow, bundle.guests, fromD, toD, pairOpts);

  let rows: GuestListRow[] = [...bundle.guests.values()]
    .filter((g) => counts.has(g.id) || (visitsByGuest.get(g.id)?.length ?? 0) > 0)
    .map((g) => {
      const windowVisits = visitsByGuest.get(g.id) ?? [];
      const visitCount = counts.get(g.id) ?? windowVisits.length;
      const lv = lastVisit.get(g.id) ?? null;
      const demo = aggregateGuestDemographics(g, windowVisits);
      const tags = computeGuestTags({
        guest: g,
        visitCount,
        lastVisit: lv,
        windowVisits,
        windowFrom: fromD,
        windowTo: toD,
        social: socialIndex.get(g.id) ?? EMPTY_SOCIAL,
      });
      return {
        id: g.id,
        refCode: g.refCode,
        name: g.name,
        hasCustomName: g.hasCustomName,
        photoUrl: g.photoUrl,
        comment: g.comment || "",
        visitCount,
        lastVisit: lv?.toISOString() ?? null,
        createdAt: g.createdAt.toISOString(),
        etalonCount: g.etalonCount,
        isEmployee: g.isEmployee,
        isNew: isNewVisitor(g.firstSeenAt, toD),
        gender: demo.gender,
        ageRange: demo.ageRange,
        tags,
      } satisfies GuestListRow;
    });

  if (q) {
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.refCode.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q),
    );
  }

  const filterCounts: Partial<Record<GuestListFilter, number>> = { all: rows.length };
  for (const f of GUEST_LIST_FILTERS) {
    if (f === "all") continue;
    filterCounts[f] = rows.filter((r) => guestMatchesFilter(r.tags, f, r.gender)).length;
  }

  if (filter !== "all") {
    rows = rows.filter((r) => guestMatchesFilter(r.tags, filter, r.gender));
  }

  rows.sort((a, b) => {
    switch (sort) {
      case "visits_desc":
        return b.visitCount - a.visitCount || cmpDate(b.lastVisit, a.lastVisit);
      case "visits_asc":
        return a.visitCount - b.visitCount || cmpDate(a.lastVisit, b.lastVisit);
      case "last_visit_desc":
        return cmpDate(b.lastVisit, a.lastVisit);
      case "last_visit_asc":
        return cmpDate(a.lastVisit, b.lastVisit);
    }
  });

  const total = rows.length;
  const start = (page - 1) * pageSize;
  const pageRows = rows.slice(start, start + pageSize);
  const res: GuestsResponse = {
    rows: pageRows,
    total,
    page,
    pageSize,
    range: { from, to },
    filter,
    counts: filterCounts,
  };
  return NextResponse.json(res);
}

function cmpDate(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}
