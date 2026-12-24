import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { db } from "./db";

/** Demo guest portrait. Live venues use Vision instead. */
export async function demoGuestImageResponse(venueId: string, guestId: string): Promise<NextResponse | null> {
  const guest = await db.guest.findUnique({ where: { id: guestId } });
  if (!guest || guest.venueId !== venueId || !guest.photoUrl) return null;
  if (guest.photoUrl.startsWith("http")) {
    return NextResponse.redirect(guest.photoUrl);
  }
  const rel = guest.photoUrl.replace(/^\//, "");
  try {
    const file = await readFile(path.join(process.cwd(), "public", rel));
    const contentType = rel.endsWith(".jpg") || rel.endsWith(".jpeg") ? "image/jpeg" : "image/png";
    return new NextResponse(file, {
      headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return null;
  }
}
