import assert from "node:assert/strict";

// Lightweight smoke test without a full Jest setup — imports compiled TS via tsx if available.
// Run: bun scripts/test-visit-days.mjs  OR  node --import tsx scripts/test-visit-days.mjs

const {
  toDayKey,
  isoToDates,
  visitDayCounts,
  visitsAsVisitDays,
  VENUE_TZ,
} = await import("../src/lib/analytics.ts");

const venueId = "v1";
const guest = "g1";

// Same count day (06:00–06:00), three detections → 1 visit-day.
// 05:50 is still the previous count day.
const dayA = [
  { id: "1", guestId: guest, venueId, enteredAt: new Date("2026-11-05T06:10:00+05:00") },
  { id: "2", guestId: guest, venueId, enteredAt: new Date("2026-11-05T12:00:00+05:00") },
  { id: "3", guestId: guest, venueId, enteredAt: new Date("2026-11-05T21:40:00+05:00") },
];
assert.equal(visitDayCounts(dayA).get(guest), 1);
assert.equal(visitsAsVisitDays(dayA).length, 1);
assert.equal(toDayKey(dayA[0].enteredAt, VENUE_TZ), "2026-11-05");
assert.equal(toDayKey(new Date("2026-11-05T05:50:00+05:00"), VENUE_TZ), "2026-11-04");

// After midnight, before 06:00, is still the count day that opened yesterday.
const late = new Date("2026-11-05T23:50:00+05:00");
const earlyNext = new Date("2026-11-06T00:10:00+05:00");
const nextOpen = new Date("2026-11-06T06:00:00+05:00");
assert.equal(toDayKey(late), "2026-11-05");
assert.equal(toDayKey(earlyNext), "2026-11-05");
assert.equal(toDayKey(nextOpen), "2026-11-06");
assert.equal(
  visitDayCounts([
    { id: "a", guestId: guest, venueId, enteredAt: late },
    { id: "b", guestId: guest, venueId, enteredAt: earlyNext },
  ]).get(guest),
  1,
);

// A selected date is the 06:00 that opens that count day, through 05:59 next morning.
const [from, to] = isoToDates("2026-11-05", "2026-11-05");
assert.equal(toDayKey(from), "2026-11-05");
assert.equal(toDayKey(to), "2026-11-05");
assert.ok(dayA[0].enteredAt >= from && dayA[0].enteredAt <= to);
assert.ok(earlyNext >= from && earlyNext <= to);
assert.ok(new Date("2026-11-05T05:50:00+05:00") < from);
assert.ok(nextOpen > to);

const { countDayKey } = await import("../src/lib/count-day.ts");
const { previousRange } = await import("../src/lib/date.ts");
assert.equal(countDayKey(new Date("2026-11-28T05:59:00+05:00")), "2026-11-27");
assert.equal(countDayKey(new Date("2026-11-28T06:00:00+05:00")), "2026-11-28");
assert.deepEqual(previousRange("2026-11-21", "2026-11-27"), {
  from: "2026-11-14",
  to: "2026-11-20",
});

console.log("ok visit-day credits");
