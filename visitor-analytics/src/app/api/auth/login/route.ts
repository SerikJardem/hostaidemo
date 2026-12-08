import { NextResponse } from "next/server";
import { IS_LIVE } from "@/lib/config";
import { authenticateOwner } from "@/lib/owners";
import { setSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!IS_LIVE) {
    return NextResponse.json({ error: "login only in live mode" }, { status: 400 });
  }
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const email = String(body.email || "").trim();
  const password = String(body.password || "");
  if (!email || !password) {
    return NextResponse.json({ error: "email and password required" }, { status: 400 });
  }
  const owner = await authenticateOwner(email, password);
  if (!owner) {
    return NextResponse.json({ error: "invalid credentials" }, { status: 401 });
  }
  await setSessionCookie({
    email: owner.email,
    venueId: owner.venueId,
    name: owner.name,
  });
  return NextResponse.json({
    ok: true,
    email: owner.email,
    venueId: owner.venueId,
    name: owner.name,
  });
}
