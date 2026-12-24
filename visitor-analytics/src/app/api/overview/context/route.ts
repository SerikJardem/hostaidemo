import { NextResponse } from "next/server";
import { requireOwnerVenue } from "@/lib/auth-guard";
import { fetchAlmatyWeather } from "@/lib/city-weather";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const lang = searchParams.get("lang") === "en" ? "en" : "ru";
  if (!from || !to) {
    return NextResponse.json({ error: "from, to are required" }, { status: 400 });
  }

  const auth = await requireOwnerVenue(searchParams.get("venueId"));
  if (auth instanceof NextResponse) return auth;

  const weather = await fetchAlmatyWeather(from, to, lang);
  return NextResponse.json({
    city: lang === "en" ? "Almaty" : "Алматы",
    weather,
  });
}
