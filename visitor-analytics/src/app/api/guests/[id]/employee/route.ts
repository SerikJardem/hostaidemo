import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildGuestProfile, isoToDates } from "@/lib/analytics";
import type { GuestRow, VisitRow } from "@/lib/analytics";
import { IS_LIVE } from "@/lib/config";
import { requireOwnerVenue } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (IS_LIVE) {
    return NextResponse.json(
      { error: "Mark employee from Telegram / ops for live venues" },
      { status: 403 },
    );
  }

  const { id } = await params;
  let body: { isEmployee?: boolean } = {};
  try {
    body = await req.json();
  } catch {
    /* ignore */
  }
  const url = new URL(req.url);
  const lang = (url.searchParams.get("lang") === "en" ? "en" : "ru") as "ru" | "en";
  const isEmployee = Boolean(body.isEmployee);

  const auth = await requireOwnerVenue(url.searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;

  const guest = await db.guest.findUnique({ where: { id } });
  if (!guest) {
    return NextResponse.json({ error: lang === "en" ? "Guest not found" : "Посетитель не найден" }, { status: 404 });
  }

  const updated = await db.guest.update({
    where: { id },
    data: {
      isEmployee,
      employeeSetBy: lang === "en" ? "A. Nurgaliyev (manager)" : "А. Нургалиев (управляющий)",
      employeeSetAt: new Date(),
    },
    include: { venue: true },
  });

  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const [fromD, toD] = from && to ? isoToDates(from, to) : [new Date(0), new Date()];

  const allVisits = await db.visit.findMany({ where: { guestId: id } });
  const hasCustomName =
    Boolean(updated.name?.trim()) && !/^Посетитель\s*#/i.test(updated.name);
  const guestRow: GuestRow = {
    id: updated.id,
    venueId: updated.venueId,
    refCode: updated.refCode,
    name: hasCustomName ? updated.name : updated.refCode,
    hasCustomName,
    photoUrl: updated.photoUrl,
    comment: "",
    isEmployee: updated.isEmployee,
    employeeSetBy: updated.employeeSetBy,
    employeeSetAt: updated.employeeSetAt,
    firstSeenAt: updated.firstSeenAt,
    createdAt: updated.createdAt ?? updated.firstSeenAt,
    etalonCount: updated.photoUrl ? 1 : 0,
    gender: updated.gender,
    ageRange: updated.ageRange,
  };
  const visitRows: VisitRow[] = allVisits.map((v) => ({
    id: v.id,
    guestId: v.guestId,
    venueId: v.venueId,
    enteredAt: v.enteredAt,
  }));
  const windowVisitRows = visitRows.filter((v) => v.enteredAt >= fromD && v.enteredAt <= toD);

  const profile = buildGuestProfile(
    guestRow,
    updated.venue.name,
    windowVisitRows,
    visitRows,
    from ?? "",
    to ?? "",
    lang,
  );
  return NextResponse.json(profile);
}
