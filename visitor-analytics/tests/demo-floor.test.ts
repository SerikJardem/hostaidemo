import { describe, expect, test } from "bun:test";
import { buildDemoFloor, demoGuestIdFromEvent, findDemoPerson, hideDemoPair, type DemoFloorGuest, type DemoFloorVisit } from "../src/lib/demo-floor";

const guests: DemoFloorGuest[] = [
  { id: "g1", name: "Айгерим Богданова", refCode: "A-1", photoUrl: "/guests/a.png", isEmployee: false },
  { id: "g2", name: "Дмитрий Попов", refCode: "D-2", photoUrl: "/guests/d.png", isEmployee: false },
  { id: "g3", name: "Мария Голубева", refCode: "M-3", photoUrl: null, isEmployee: false },
  { id: "s1", name: "Дарья Морозова", refCode: "S-1", photoUrl: "/guests/s.png", isEmployee: true },
];

const visits: DemoFloorVisit[] = [
  { id: "v1", guestId: "g1", enteredAt: new Date("2026-12-17T12:00:00Z") },
  { id: "v2", guestId: "s1", enteredAt: new Date("2026-12-17T11:00:00Z") },
  { id: "v9", guestId: "missing", enteredAt: new Date("2026-12-17T13:00:00Z") },
];

describe("demo floor", () => {
  test("fills arrivals, team, and a lookalike pair from the seed", () => {
    const floor = buildDemoFloor("cafe", guests, visits, 0, 8);
    expect(floor.events.map((e) => e.user_id)).toEqual(["g1", "s1"]);
    expect(floor.events[0]?.outcome).toBe("known");
    expect(floor.events[1]?.outcome).toBe("team");
    expect(floor.events[0]?.has_image).toBe(true);
    expect(floor.staff.map((s) => s.user_id)).toEqual(["s1"]);
    expect(floor.pairs.total).toBe(1);
    expect(floor.pairs.items[0]?.user_a.display_name).toBe("Айгерим Богданова");
    expect(floor.pairs.items[0]?.user_b.display_name).toBe("Дмитрий Попов");
  });

  test("hides a pair after the demo resolves it", () => {
    const extra: DemoFloorGuest[] = [
      { id: "g4", name: "Ольга", refCode: "O-4", photoUrl: "/guests/o.png", isEmployee: false },
      { id: "g5", name: "Роман", refCode: "R-5", photoUrl: "/guests/r.png", isEmployee: false },
    ];
    const before = buildDemoFloor("cafe", extra, [], 0, 8);
    expect(before.pairs.total).toBe(1);
    hideDemoPair(before.pairs.items[0]?.pair_id || "");
    expect(buildDemoFloor("cafe", extra, [], 0, 8).pairs.total).toBe(0);
    expect(buildDemoFloor("cafe", guests, visits, 0, 8).pairs.total).toBe(1);
  });

  test("finds a guest by name or code and reads the guest id from an arrival", () => {
    expect(findDemoPerson(guests, "айг")?.user_id).toBe("g1");
    expect(findDemoPerson(guests, "d-2")?.short_key).toBe("D-2");
    expect(findDemoPerson(guests, "x")).toBeNull();
    expect(demoGuestIdFromEvent("demo:g1:v1")).toBe("g1");
    expect(demoGuestIdFromEvent("live-1")).toBeNull();
  });
});
