import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { hideDemoPair } from "@/lib/demo-floor";
import { resolveVisionPair } from "@/lib/vision";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ pairId: string }> },
) {
  const { pairId } = await params;
  const auth = await requireOwnerVenue(new URL(req.url).searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  if (!IS_LIVE) {
    hideDemoPair(pairId);
    return NextResponse.json({ ok: true });
  }
  const body = (await req.json().catch(() => null)) as { same?: boolean } | null;
  if (!body || typeof body.same !== "boolean") {
    return NextResponse.json({ error: "same required" }, { status: 400 });
  }
  await resolveVisionPair(auth.venueId, pairId, body.same, auth.session.email || "owner");
  return NextResponse.json({ ok: true });
}
