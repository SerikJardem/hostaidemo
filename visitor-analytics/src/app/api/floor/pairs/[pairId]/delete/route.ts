import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { hideDemoPair } from "@/lib/demo-floor";
import { deleteVisionPairSide } from "@/lib/vision";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ pairId: string }> },
) {
  const { pairId } = await params;
  const auth = await requireOwnerVenue(new URL(req.url).searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as { side?: string } | null;
  const side = body?.side === "a" || body?.side === "b" ? body.side : null;
  if (!side) return NextResponse.json({ error: "side required" }, { status: 400 });
  if (!IS_LIVE) {
    hideDemoPair(pairId);
    return NextResponse.json({ ok: true });
  }
  await deleteVisionPairSide(auth.venueId, pairId, side, auth.session.email || "owner");
  return NextResponse.json({ ok: true });
}
