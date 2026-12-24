import type { GuestRow, VisitRow } from "./analytics";
import type { ProductLine, Venue } from "./types";
import { BASE_PATH } from "./config";
import {
  analyticsExportSinceUnix,
  fetchVisionExport,
  fetchVisionVenue,
  type VisionExport,
} from "./vision";

export interface LiveVenueBundle {
  venue: Venue;
  guests: Map<string, GuestRow>;
  visits: VisitRow[];
  mapped: boolean;
}

function normalizeProductLine(raw?: string | null): ProductLine | undefined {
  const line = String(raw || "").toLowerCase();
  if (line === "horeca" || line === "retail") return line;
  return undefined;
}

function tsToDate(ts: number | null | undefined): Date {
  if (!ts || ts <= 0) return new Date(0);
  // vision stores unix seconds
  const ms = ts < 1e12 ? ts * 1000 : ts;
  return new Date(ms);
}

export function mapVisionExport(payload: VisionExport): LiveVenueBundle {
  const venueId = payload.venue?.venue_id || "";
  const venue: Venue = {
    id: venueId,
    name: payload.venue?.name || venueId,
    address: null,
    timezone: "Asia/Almaty",
    productLine: normalizeProductLine(payload.venue?.product_line),
  };
  const guests = new Map<string, GuestRow>();
  for (const g of payload.guests || []) {
    const id = g.user_id;
    const created = tsToDate(g.created_at ?? null);
    const firstVisit = tsToDate(g.first_seen);
    // Lifetime first create wins over window-sliced first visit when available.
    const first =
      created.getTime() > 0 && (firstVisit.getTime() <= 0 || created <= firstVisit)
        ? created
        : firstVisit;
    const genderRaw = String(g.gender || "").trim().toLowerCase();
    const gender = genderRaw === "male" || genderRaw === "female" ? genderRaw : null;
    const ageRange = String(g.age_range || "").trim() || null;
    const displayName = (g.display_name || "").trim();
    const shortKey = (g.short_key || "").trim() || id.slice(0, 8);
    const hasCustomName = Boolean(displayName);
    guests.set(id, {
      id,
      venueId,
      refCode: shortKey,
      name: hasCustomName ? displayName : shortKey,
      hasCustomName,
      photoUrl: g.has_face ? `${BASE_PATH}/api/guests/${encodeURIComponent(id)}/photo` : null,
      comment: String(g.comment || "").trim(),
      isEmployee: String(g.role || "") === "employee",
      employeeSetBy: null,
      employeeSetAt: null,
      firstSeenAt: first,
      createdAt: created.getTime() > 0 ? created : first,
      etalonCount: g.has_face ? 1 : 0,
      gender,
      ageRange,
    });
  }
  const visits: VisitRow[] = (payload.visits || []).map((v) => {
    const gRaw = String(v.gender || "").trim().toLowerCase();
    const gender = gRaw === "male" || gRaw === "female" ? gRaw : null;
    const ageRange = String(v.age_range || "").trim() || null;
    return {
      id: v.visit_id,
      guestId: v.user_id,
      venueId,
      enteredAt: tsToDate(v.seen_at),
      gender,
      ageRange,
    };
  });
  // Ensure guests exist for any visit without a profile row
  for (const v of visits) {
    if (!guests.has(v.guestId)) {
      guests.set(v.guestId, {
        id: v.guestId,
        venueId,
        refCode: v.guestId.slice(0, 8),
        name: v.guestId.slice(0, 8),
        hasCustomName: false,
        photoUrl: null,
        comment: "",
        isEmployee: false,
        employeeSetBy: null,
        employeeSetAt: null,
        firstSeenAt: v.enteredAt,
        createdAt: v.enteredAt,
        etalonCount: 0,
        gender: null,
        ageRange: null,
      });
    }
  }
  return { venue, guests, visits, mapped: true };
}

/** Venue registry only — used for fast workspace bootstrap (no visit export). */
export async function loadLiveVenueMeta(venueId: string): Promise<LiveVenueBundle> {
  const meta = await fetchVisionVenue(venueId);
  const productLine = normalizeProductLine(meta?.product_line);
  if (!meta) {
    return {
      venue: { id: venueId, name: venueId, address: null, timezone: "Asia/Almaty" },
      guests: new Map(),
      visits: [],
      mapped: false,
    };
  }
  return {
    venue: {
      id: meta.venue_id || venueId,
      name: meta.name || venueId,
      address: null,
      timezone: "Asia/Almaty",
      productLine,
    },
    guests: new Map(),
    visits: [],
    mapped: true,
  };
}

/** Fire-and-forget: pull the shared analytics window into the in-process export cache. */
export function warmLiveVenueExport(venueId: string): void {
  void loadLiveVenue(venueId, analyticsExportSinceUnix()).catch((err) => {
    console.warn("warmLiveVenueExport failed", venueId, err);
  });
}

export async function loadLiveVenue(
  venueId: string,
  sinceUnixSec?: number,
): Promise<LiveVenueBundle> {
  const meta = await fetchVisionVenue(venueId);
  const productLine = normalizeProductLine(meta?.product_line);
  if (!meta) {
    return {
      venue: {
        id: venueId,
        name: venueId,
        address: null,
        timezone: "Asia/Almaty",
      },
      guests: new Map(),
      visits: [],
      mapped: false,
    };
  }
  const payload = await fetchVisionExport(venueId, sinceUnixSec);
  if (!payload) {
    return {
      venue: {
        id: meta.venue_id || venueId,
        name: meta.name || venueId,
        address: null,
        timezone: "Asia/Almaty",
        productLine,
      },
      guests: new Map(),
      visits: [],
      mapped: true,
    };
  }
  const mapped = mapVisionExport(payload);
  mapped.venue.name = meta.name || mapped.venue.name;
  mapped.venue.productLine = productLine ?? mapped.venue.productLine;
  return mapped;
}
