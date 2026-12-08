import { db } from "./db";
import { IS_LIVE } from "./config";
import type { GuestRow, VisitRow } from "./analytics";
import type { Venue } from "./types";
import { loadLiveVenue, type LiveVenueBundle } from "./live-data";
import { analyticsExportSinceUnix } from "./vision";

export interface VenueBundle {
  venue: Venue;
  guests: Map<string, GuestRow>;
  visits: VisitRow[];
  /** Live mode: false when venue_id is not in sj-test-vision. */
  mapped: boolean;
}

async function loadDemoVenue(venueId: string, prevFrom: Date, toD: Date): Promise<VenueBundle> {
  const venueRow = await db.venue.findUnique({ where: { id: venueId } });
  if (!venueRow) {
    throw new Error("venue_not_found");
  }
  const venue: Venue = {
    id: venueRow.id,
    name: venueRow.name,
    address: venueRow.address,
    timezone: venueRow.timezone,
  };
  const guests = await db.guest.findMany({ where: { venueId } });
  const guestMap = new Map<string, GuestRow>(
    guests.map((g) => {
      // Demo names that look like synthetic IDs are not "custom".
      const hasCustomName = Boolean(g.name?.trim()) && !/^Посетитель\s*#/i.test(g.name);
      return [
        g.id,
        {
          id: g.id,
          venueId: g.venueId,
          refCode: g.refCode,
          name: hasCustomName ? g.name : g.refCode,
          hasCustomName,
          photoUrl: g.photoUrl,
          comment: "",
          isEmployee: g.isEmployee,
          employeeSetBy: g.employeeSetBy,
          employeeSetAt: g.employeeSetAt,
          firstSeenAt: g.firstSeenAt,
          createdAt: g.createdAt ?? g.firstSeenAt,
          etalonCount: g.photoUrl ? 1 : 0,
          gender: g.gender,
          ageRange: g.ageRange,
        },
      ];
    }),
  );
  const visits = await db.visit.findMany({
    where: { venueId, enteredAt: { gte: prevFrom, lte: toD } },
  });
  const visitRows: VisitRow[] = visits.map((v) => ({
    id: v.id,
    guestId: v.guestId,
    venueId: v.venueId,
    enteredAt: v.enteredAt,
  }));
  return { venue, guests: guestMap, visits: visitRows, mapped: true };
}

/** Load guests+visits for analytics. In live mode uses sj-test-vision. */
export async function loadVenueData(
  venueId: string,
  prevFrom: Date,
  toD: Date,
): Promise<VenueBundle> {
  if (!IS_LIVE) {
    return loadDemoVenue(venueId, prevFrom, toD);
  }
  // Prefer the shared warm window (hour-bucketed) so Overview / Guests / Social hit one cache.
  // If the requested range starts earlier, widen `since` for that request only.
  const neededSince = Math.floor(prevFrom.getTime() / 1000);
  const since = Math.min(neededSince, analyticsExportSinceUnix());
  const live: LiveVenueBundle = await loadLiveVenue(venueId, since);
  const visits = live.visits.filter((v) => v.enteredAt >= prevFrom && v.enteredAt <= toD);
  return {
    venue: live.venue,
    guests: live.guests,
    visits,
    mapped: live.mapped,
  };
}

export async function listDemoVenues(): Promise<Venue[]> {
  const rows = await db.venue.findMany({ orderBy: { name: "asc" } });
  return rows.map((v) => ({
    id: v.id,
    name: v.name,
    address: v.address,
    timezone: v.timezone,
  }));
}
