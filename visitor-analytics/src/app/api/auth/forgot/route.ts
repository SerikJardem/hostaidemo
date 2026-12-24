import { NextResponse } from "next/server";
import { IS_LIVE } from "@/lib/config";
import { sendOwnerPasswordEmail, ownerMailConfigured } from "@/lib/owner-mail";
import { clearOwnerCache, listOwners, setOwnerPassword } from "@/lib/owners";
import { resetOwnerPassword } from "@/lib/password-reset";

export const dynamic = "force-dynamic";

const recent = new Map<string, number>();
const WINDOW_MS = 60_000;

export async function POST(req: Request) {
  if (!IS_LIVE) {
    return NextResponse.json({ error: "login only in live mode" }, { status: 400 });
  }
  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const email = String(body.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "email required" }, { status: 400 });
  }
  const now = Date.now();
  const last = recent.get(email) ?? 0;
  if (now - last < WINDOW_MS) {
    return NextResponse.json({
      ok: true,
      message: "Если этот email есть в HostAI, новый пароль уже отправлен.",
    });
  }

  if (!ownerMailConfigured()) {
    return NextResponse.json({ error: "mail_unconfigured" }, { status: 503 });
  }

  clearOwnerCache();
  const owners = await listOwners();
  const result = await resetOwnerPassword({
    email,
    mailConfigured: true,
    owners,
    send: (owner, password) =>
      sendOwnerPasswordEmail({ to: owner.email, name: owner.name, password }),
    writePassword: setOwnerPassword,
  });

  if (result === "failed") {
    return NextResponse.json({ error: "mail_failed" }, { status: 502 });
  }
  recent.set(email, now);
  return NextResponse.json({
    ok: true,
    message: "Если этот email есть в HostAI, новый пароль уже отправлен.",
  });
}
