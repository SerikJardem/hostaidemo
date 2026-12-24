import type { FloorEvent, FloorOutcome, FloorPerson, FloorResponse } from "./types";

export type DemoFloorGuest = {
  id: string;
  name: string;
  refCode: string;
  photoUrl: string | null;
  isEmployee: boolean;
};

export type DemoFloorVisit = {
  id: string;
  guestId: string;
  enteredAt: Date;
};

const hiddenDemoPairIds = new Set<string>();

export function hideDemoPair(pairId: string): void {
  if (pairId.startsWith("demo-pair-")) hiddenDemoPairIds.add(pairId);
}

export function demoGuestIdFromEvent(eventId: string): string | null {
  if (!eventId.startsWith("demo:")) return null;
  const guestId = eventId.split(":")[1]?.trim();
  return guestId || null;
}

function person(guest: DemoFloorGuest): FloorPerson {
  return {
    user_id: guest.id,
    short_key: guest.refCode,
    display_name: guest.name.trim() || guest.refCode,
    role: guest.isEmployee ? "employee" : "visitor",
    has_face: Boolean(guest.photoUrl),
  };
}

function outcome(guest: DemoFloorGuest): FloorOutcome {
  return guest.isEmployee ? "team" : "known";
}

export function findDemoPerson(guests: DemoFloorGuest[], query: string): FloorPerson | null {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return null;
  const exact = guests.find((g) => g.refCode.toLowerCase() === q);
  const hit =
    exact ||
    guests.find((g) => g.name.toLowerCase().includes(q)) ||
    guests.find((g) => g.refCode.toLowerCase().includes(q));
  return hit ? person(hit) : null;
}

/** Sample «Сейчас» for the seeded demo. Live venues keep using Vision. */
export function buildDemoFloor(
  venueId: string,
  guests: DemoFloorGuest[],
  visits: DemoFloorVisit[],
  offset: number,
  limit: number,
): FloorResponse {
  const byId = new Map(guests.map((g) => [g.id, g]));
  const events: FloorEvent[] = [];
  const sorted = [...visits].sort((a, b) => b.enteredAt.getTime() - a.enteredAt.getTime());
  for (const visit of sorted) {
    const guest = byId.get(visit.guestId);
    if (!guest) continue;
    events.push({
      event_id: `demo:${guest.id}:${visit.id}`,
      ts: Math.floor(visit.enteredAt.getTime() / 1000),
      outcome: outcome(guest),
      display_name: guest.name.trim() || guest.refCode,
      short_key: guest.refCode,
      user_id: guest.id,
      role: guest.isEmployee ? "employee" : "visitor",
      place: "Вход",
      has_image: Boolean(guest.photoUrl),
    });
    if (events.length >= 8) break;
  }

  const staff = guests.filter((g) => g.isEmployee).slice(0, 12).map(person);
  const visitors = guests.filter((g) => !g.isEmployee && g.photoUrl);
  const pool = (visitors.length >= 2 ? visitors : guests.filter((g) => !g.isEmployee)).slice(0, 6);
  const pairs = [];
  for (let i = 0; i + 1 < pool.length; i += 2) {
    const a = pool[i];
    const b = pool[i + 1];
    const pair_id = `demo-pair-${a.id}-${b.id}`;
    if (hiddenDemoPairIds.has(pair_id)) continue;
    pairs.push({ pair_id, user_a: person(a), user_b: person(b) });
  }
  const start = Math.max(0, offset);
  return {
    venue_id: venueId,
    events,
    staff,
    pairs: {
      total: pairs.length,
      offset: start,
      limit,
      items: pairs.slice(start, start + limit),
    },
  };
}
