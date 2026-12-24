// Seed script for the Host AI Guest Analytics Workspace.
// Generates realistic venues, guests and visits, including planted recurring
// co-visit clusters that the social-connections analysis can legitimately surface.
//
// Run with:  bun ./prisma/seed.ts

import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

/* -------------------------- deterministic RNG -------------------------- */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20251028);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

/* --------------------------------- data --------------------------------- */
const VENUES = [
  { name: "Торговый центр", address: "ул. Абая 120, Алматы", tz: "Asia/Almaty" },
  { name: "Кафе Огонёк", address: "пр. Достык 86, Алматы", tz: "Asia/Almaty" },
  { name: "Магазин Одежды", address: "ул. Бейбітшілік 10, Астана", tz: "Asia/Almaty" },
];

const FIRST_NAMES = [
  "Алексей", "Мария", "Дмитрий", "Анна", "Сергей", "Елена", "Андрей", "Ольга",
  "Иван", "Наталья", "Павел", "Светлана", "Артём", "Юлия", "Максим", "Алина",
  "Кирилл", "Дарья", "Рустам", "Камила", "Тимур", "Айгерим", "Данияр", "Мадина",
  "Виктор", "Татьяна", "Николай", "Вера", "Олег", "Полина", "Роман", "Эльвира",
];
const LAST_NAMES = [
  "Смирнов", "Иванова", "Петров", "Кузнецова", "Соколов", "Попова", "Лебедев",
  "Ковалёва", "Орлов", "Морозова", "Власов", "Зайцева", "Павлов", "Семёнова",
  "Голубев", "Виноградова", "Богданов", "Воробьёва", "Фёдоров", "Михайлова",
];

const HORIZON_DAYS = 100;

/** venueId -> photos available in /public/guests */
const PHOTOS = ["p1.png", "p2.png", "p3.png", "p4.png", "p5.png", "p6.png", "p7.png", "p8.png"];

/** CV-derived age ranges (simulating a face-recognition pipeline output). */
const AGE_RANGES = ["18-25", "26-35", "36-45", "46-55", "56+"];

/* ----------------------------- helpers ----------------------------- */
function dayOffsetToISO(offset: number, hour: number, minute: number): Date {
  // offset = days before today (0 = today)
  const d = new Date();
  d.setDate(d.getDate() - offset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** Weighted arrival-hour generator based on a "crowd type". */
function arrivalHour(type: "lunch" | "dinner" | "evening" | "mixed"): number {
  let center: number;
  let spread: number;
  switch (type) {
    case "lunch":
      center = 13; spread = 1.1; break;
    case "dinner":
      center = 20; spread = 1.2; break;
    case "evening":
      center = 22; spread = 1.4; break;
    case "mixed":
    default:
      center = rand() < 0.5 ? 13 : 20; spread = 1.3; break;
  }
  // gaussian-ish via average of two uniforms
  const g = (rand() + rand()) / 2 - 0.5;
  const h = Math.round(center + g * 2 * spread);
  return Math.max(10, Math.min(23, h));
}

function arrivalMinute(): number {
  return randInt(0, 59);
}

/** Fisher-Yates shuffle (returns a new array, does not mutate input). */
function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

interface GuestPlan {
  refCode: string;
  name: string;
  photoUrl: string | null;
  isEmployee: boolean;
  crowdType: "lunch" | "dinner" | "evening" | "mixed";
  // probability of visiting on any given active day
  dailyRate: number;
  // weekend bias: >0 favors Fri/Sat, <0 favors weekdays
  weekendBias: number;
  // CV-derived demographics (simulating a computer-vision pipeline output).
  gender: "male" | "female";
  ageRange: string;
}

function buildGuests(venueIdx: number, count: number, baseRef: number): GuestPlan[] {
  const guests: GuestPlan[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < count; i++) {
    let name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    let guard = 0;
    while (usedNames.has(name) && guard < 20) {
      name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
      guard++;
    }
    usedNames.add(name);

    const isEmployee = i < 3; // first few are staff
    const crowdRoll = rand();
    const crowdType: GuestPlan["crowdType"] =
      crowdRoll < 0.35 ? "dinner" : crowdRoll < 0.6 ? "lunch" : crowdRoll < 0.8 ? "mixed" : "evening";

    // Frequency profile: most guests light, a chunk regular, few heavy.
    const freqRoll = rand();
    let dailyRate: number;
    if (isEmployee) dailyRate = 0.55 + rand() * 0.3; // staff present often
    else if (freqRoll < 0.55) dailyRate = 0.02 + rand() * 0.03; // rare
    else if (freqRoll < 0.85) dailyRate = 0.06 + rand() * 0.07; // regular
    else dailyRate = 0.14 + rand() * 0.1; // heavy regular

    const weekendBias = crowdType === "evening" ? randInt(1, 3) : randInt(-1, 2);

    // CV-derived demographics: gender ~50/50, age weighted toward 26-45 core.
    const gender: "male" | "female" = rand() < 0.5 ? "male" : "female";
    const ageRoll = rand();
    const ageRange =
      ageRoll < 0.15 ? "18-25" :
      ageRoll < 0.45 ? "26-35" :
      ageRoll < 0.72 ? "36-45" :
      ageRoll < 0.9  ? "46-55" : "56+";

    guests.push({
      refCode: `П-${baseRef + i}`,
      name,
      photoUrl: null,
      isEmployee,
      crowdType,
      dailyRate,
      weekendBias,
      gender,
      ageRange,
    });
  }
  return guests;
}

async function main() {
  console.log("Clearing existing data…");
  await db.visit.deleteMany();
  await db.guest.deleteMany();
  await db.venue.deleteMany();

  let refCounter = 1001;

  for (let v = 0; v < VENUES.length; v++) {
    const vdef = VENUES[v];
    const venue = await db.venue.create({ data: { name: vdef.name, address: vdef.address, timezone: vdef.tz } });

    const guestCount = randInt(46, 58);
    const plans = buildGuests(v, guestCount, refCounter);
    refCounter += guestCount + 50;

    // Assign photos to the top ~20 non-employee guests (cycle the 8 portraits).
    const nonStaff = plans.filter((p) => !p.isEmployee).sort((a, b) => b.dailyRate - a.dailyRate);
    const photoStart = v * 3;
    nonStaff.slice(0, 20).forEach((g, i) => {
      g.photoUrl = `/guests/${PHOTOS[(photoStart + i) % PHOTOS.length]}`;
    });

    // Pre-compute the weekday weights for each guest.
    const weekdayWeight = (bias: number): number[] => {
      // [Sun..Sat]
      const base = [0.8, 1.0, 1.0, 1.0, 1.0, 1.2, 1.1];
      return base.map((w, idx) => (idx === 5 || idx === 6 ? w + bias * 0.4 : w - bias * 0.05));
    };

    // Plans carry an index we can map to a DB id after insertion.
    const plansWithIdx = plans.map((plan, idx) => ({ plan, idx }));
    const weightsByPlan = new Map(plansWithIdx.map((p) => [p.idx, weekdayWeight(p.plan.weekendBias)]));

    // First, generate all visits keyed by plan index. firstSeenAt will be derived
    // from the actual earliest visit, guaranteeing consistency.
    const visitsByPlan: { planIdx: number; enteredAt: Date }[] = [];

    // Background visits: for each day in horizon, each guest visits by daily rate, weighted by weekday.
    for (let offset = 0; offset < HORIZON_DAYS; offset++) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const wd = d.getDay();
      for (const p of plansWithIdx) {
        const w = weightsByPlan.get(p.idx)![wd];
        if (rand() < p.plan.dailyRate * w) {
          const h = arrivalHour(p.plan.crowdType);
          const m = arrivalMinute();
          visitsByPlan.push({ planIdx: p.idx, enteredAt: dayOffsetToISO(offset, h, m) });
        }
      }
    }

    /* ---- planted recurring co-visit clusters ----
       These intentionally create guests with recurring arrival-time proximity.
       They are still real records; the analysis surfaces them as evidence.
       Shared days are split between recent and historical so any window
       (including the default 30 days) contains meaningful recurrence. */
    const nonStaffIdx = plansWithIdx.filter((p) => !p.plan.isEmployee);
    const clusters = randInt(2, 3); // 2-3 clusters per venue
    for (let c = 0; c < clusters; c++) {
      const size = rand() < 0.5 ? 2 : rand() < 0.7 ? 3 : 4;
      const members: typeof nonStaffIdx = [];
      const used = new Set<number>();
      while (members.length < size && used.size < nonStaffIdx.length) {
        const g = pick(nonStaffIdx);
        if (!used.has(g.idx)) {
          used.add(g.idx);
          members.push(g);
        }
      }
      if (members.length < 2) continue;
      const totalShared = randInt(5, 8);
      const hour = arrivalHour(members[0].plan.crowdType);
      // ~60% of shared days in the most recent 35 days, rest spread across horizon.
      for (let s = 0; s < totalShared; s++) {
        const recent = s < Math.ceil(totalShared * 0.6);
        const offset = recent ? randInt(0, 34) : randInt(35, HORIZON_DAYS - 1);
        const baseMin = arrivalMinute();
        for (const m of members) {
          const drift = randInt(0, 12); // arrive within ~0-12 min of each other
          visitsByPlan.push({
            planIdx: m.idx,
            enteredAt: dayOffsetToISO(offset, hour, (baseMin + drift) % 60),
          });
        }
      }
    }

    /* ---- a single weaker (preliminary) pair, all within recent window ---- */
    if (nonStaffIdx.length >= 2) {
      const a = pick(nonStaffIdx);
      let b = pick(nonStaffIdx);
      let guard = 0;
      while (b.idx === a.idx && guard < 20) { b = pick(nonStaffIdx); guard++; }
      const hour = arrivalHour(a.plan.crowdType);
      for (let s = 0; s < 3; s++) {
        const offset = randInt(0, 28);
        const baseMin = arrivalMinute();
        visitsByPlan.push({ planIdx: a.idx, enteredAt: dayOffsetToISO(offset, hour, baseMin) });
        visitsByPlan.push({ planIdx: b.idx, enteredAt: dayOffsetToISO(offset, hour, (baseMin + randInt(5, 25)) % 60) });
      }
    }

    /* ---- planted cohort-specific pairs (for behavioral cohort analysis) ----
       These create recurring co-visit patterns with distinctive time signatures
       so the cohort classifier can surface potential colleagues / friends / family.
       They are real visit records; the cohort label is an inference, not a fact. */

    // 1) Potential colleagues: weekday lunch (13:00-13:30), 2 people.
    if (nonStaffIdx.length >= 4) {
      const picks = shuffle(nonStaffIdx).slice(0, 2);
      const sharedDays = randInt(5, 7);
      for (let s = 0; s < sharedDays; s++) {
        const offset = randInt(0, 60);
        const d = new Date();
        d.setDate(d.getDate() - offset);
        if (d.getDay() === 0 || d.getDay() === 6) continue; // weekdays only
        const baseMin = randInt(0, 25);
        for (const m of picks) {
          const drift = randInt(0, 8);
          visitsByPlan.push({
            planIdx: m.idx,
            enteredAt: dayOffsetToISO(offset, 13, (baseMin + drift) % 60),
          });
        }
      }
    }

    // 2) Potential friends: evening (20:00-21:00), 2 people.
    if (nonStaffIdx.length >= 6) {
      const picks = shuffle(nonStaffIdx).slice(2, 4);
      const sharedDays = randInt(5, 7);
      for (let s = 0; s < sharedDays; s++) {
        const offset = randInt(0, 70);
        const baseMin = randInt(0, 45);
        for (const m of picks) {
          const drift = randInt(0, 10);
          visitsByPlan.push({
            planIdx: m.idx,
            enteredAt: dayOffsetToISO(offset, 20, (baseMin + drift) % 60),
          });
        }
      }
    }

    // 3) Potential family: weekend daytime (12:00-14:00), 3 people.
    if (nonStaffIdx.length >= 8) {
      const picks = shuffle(nonStaffIdx).slice(4, 7);
      const sharedDays = randInt(4, 6);
      for (let s = 0; s < sharedDays; s++) {
        const offset = randInt(0, 70);
        const d = new Date();
        d.setDate(d.getDate() - offset);
        if (d.getDay() !== 0 && d.getDay() !== 6) continue; // weekends only
        const baseMin = randInt(0, 50);
        for (const m of picks) {
          const drift = randInt(0, 12);
          visitsByPlan.push({
            planIdx: m.idx,
            enteredAt: dayOffsetToISO(offset, 12, (baseMin + drift) % 60),
          });
        }
      }
    }

    // Compute earliest visit per plan -> firstSeenAt.
    const earliestByPlan = new Map<number, Date>();
    for (const v of visitsByPlan) {
      const cur = earliestByPlan.get(v.planIdx);
      if (!cur || v.enteredAt < cur) earliestByPlan.set(v.planIdx, v.enteredAt);
    }

    // Insert guests with derived firstSeenAt.
    const planToId = new Map<number, string>();
    for (const p of plansWithIdx) {
      const firstSeen = earliestByPlan.get(p.idx) ?? dayOffsetToISO(randInt(2, HORIZON_DAYS), 12, 0);
      const record = await db.guest.create({
        data: {
          venueId: venue.id,
          name: p.plan.name,
          refCode: p.plan.refCode,
          photoUrl: p.plan.photoUrl,
          isEmployee: p.plan.isEmployee,
          firstSeenAt: firstSeen,
          gender: p.plan.gender,
          ageRange: p.plan.ageRange,
          employeeSetBy: p.plan.isEmployee ? "А. Нургалиев (управляющий)" : null,
          employeeSetAt: p.plan.isEmployee ? dayOffsetToISO(randInt(60, 95), 10, 0) : null,
        },
      });
      planToId.set(p.idx, record.id);
    }

    const visits = visitsByPlan.map((v) => ({
      guestId: planToId.get(v.planIdx)!,
      venueId: venue.id,
      enteredAt: v.enteredAt,
    }));

    await db.visit.createMany({
      data: visits.map((v) => ({ guestId: v.guestId, venueId: v.venueId, enteredAt: v.enteredAt })),
    });

    console.log(`Venue "${venue.name}": ${plansWithIdx.length} guests, ${visits.length} visits`);
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
