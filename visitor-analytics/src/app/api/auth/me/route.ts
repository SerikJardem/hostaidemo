import { NextResponse } from "next/server";
import { IS_LIVE } from "@/lib/config";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!IS_LIVE) {
    return NextResponse.json({ mode: "demo", authenticated: false });
  }
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ mode: "live", authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    mode: "live",
    authenticated: true,
    email: session.email,
    venueId: session.venueId,
    name: session.name,
  });
}
