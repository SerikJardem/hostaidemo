import assert from "node:assert/strict";

const { calendarMarks } = await import("../src/lib/city-calendar.ts");
const { computeChurnRisk, listChurnRisk } = await import("../src/lib/analytics.ts");
const { joinTrafficContext, layerContrast } = await import("../src/lib/traffic-context.ts");

const nov = calendarMarks("2026-11-01", "2026-11-30", "ru");
assert.equal(nov.get("2026-11-10")?.payday, true);
assert.equal(nov.get("2026-11-25")?.payday, true);
assert.equal(nov.get("2026-11-11")?.payday, false);
assert.equal(nov.get("2026-11-18")?.events.length, 0);

const spring = calendarMarks("2026-03-01", "2026-05-31", "ru");
assert.equal(spring.get("2026-03-08")?.events[0]?.title, "8 Марта");
assert.equal(spring.get("2026-03-09")?.events[0]?.title, "8 Марта · перенос");
assert.equal(spring.get("2026-05-09")?.events[0]?.title, "День Победы");
assert.equal(spring.get("2026-05-11")?.events[0]?.title, "День Победы · перенос");
assert.equal(spring.get("2026-05-27")?.events[0]?.title, "Курбан айт");
assert.equal(spring.get("2026-05-28")?.events.length ?? 0, 0);

const city = calendarMarks("2026-09-01", "2026-09-30", "en");
assert.equal(city.get("2026-09-19")?.events[0]?.kind, "city");
assert.equal(city.get("2026-09-20")?.events[0]?.title, "Almaty City Day");
assert.equal(calendarMarks("2026-01-07", "2026-01-08", "ru").get("2026-01-08")?.events.length, 0);

const guest = (id) => ({
  id,
  venueId: "v",
  refCode: id,
  name: id,
  hasCustomName: false,
  photoUrl: null,
  comment: "",
  isEmployee: false,
  employeeSetBy: null,
  employeeSetAt: null,
  firstSeenAt: new Date("2026-01-01T06:00:00+05:00"),
  createdAt: new Date("2026-01-01T06:00:00+05:00"),
  etalonCount: 0,
  gender: null,
  ageRange: null,
});

function visit(id, iso) {
  return { id: `${id}-${iso}`, guestId: id, venueId: "v", enteredAt: new Date(iso) };
}

const guests = new Map([
  ["late", guest("late")],
  ["ok", guest("ok")],
]);
const visits = [
  visit("late", "2026-10-01T12:00:00+05:00"),
  visit("late", "2026-10-11T12:00:00+05:00"),
  visit("late", "2026-10-21T12:00:00+05:00"),
  visit("ok", "2026-10-01T12:00:00+05:00"),
  visit("ok", "2026-10-11T12:00:00+05:00"),
  visit("ok", "2026-10-21T12:00:00+05:00"),
  visit("ok", "2026-11-09T12:00:00+05:00"),
];
const asOf = new Date("2026-11-10T05:59:00+05:00");
const risk = computeChurnRisk(visits, guests, asOf);
assert.equal(risk.withCadence, 2);
assert.equal(risk.atRisk, 1);
assert.equal(risk.pct, 50);
const listed = listChurnRisk(visits, guests, asOf, 8);
assert.equal(listed.length, 1);
assert.equal(listed[0].id, "late");
assert.ok(listed[0].daysSince > listed[0].cadenceDays * 1.5);

const points = [
  { date: "2026-11-10", current: 40, previous: null },
  { date: "2026-11-11", current: 80, previous: null },
  { date: "2026-11-12", current: 90, previous: null },
  { date: "2026-11-25", current: 50, previous: null },
];
const weather = [
  { date: "2026-11-10", tempC: 2, precipMm: 4, summary: "дождь", wet: true },
  { date: "2026-11-11", tempC: 8, precipMm: 0, summary: "ясно", wet: false },
  { date: "2026-11-12", tempC: 9, precipMm: 0, summary: "ясно", wet: false },
  { date: "2026-11-25", tempC: 1, precipMm: 3, summary: "снег", wet: true },
];
const joined = joinTrafficContext(points, weather, "2026-11-10", "2026-11-25", "day", "ru");
assert.equal(joined[0].payday, true);
assert.equal(joined[0].wet, true);
assert.equal(joined[1].payday, false);
assert.equal(joined[3].summary, "снег");
const rain = layerContrast(joined, (p) => p.wet);
assert.deepEqual(rain, { on: 45, off: 85 });

console.log("ok context and churn");
