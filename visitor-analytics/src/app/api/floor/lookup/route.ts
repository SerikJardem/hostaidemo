import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { IS_LIVE } from "@/lib/config";
import { fetchVisionLookup } from "@/lib/vision";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const auth = await requireOwnerVenue(url.searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;
  const q = (url.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ error: "q required" }, { status: 400 });
  }
  if (!IS_LIVE) return NextResponse.json({ person: null });
  const found = await fetchVisionLookup(auth.venueId, q);
  return NextResponse.json({ person: found?.person ?? null });
}
