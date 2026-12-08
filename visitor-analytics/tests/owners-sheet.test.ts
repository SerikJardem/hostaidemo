import { describe, expect, test } from "bun:test";
import { normalizeHeader, parseSheetValues } from "../src/lib/owners";

describe("owners sheet headers", () => {
  test("normalizeHeader collapses spaces", () => {
    expect(normalizeHeader("Telegram Chat")).toBe("telegram_chat");
    expect(normalizeHeader("owner_name")).toBe("owner_name");
  });

  test("parses new column order by header name", () => {
    const rows = parseSheetValues([
      [
        "venue_name",
        "venue_id",
        "city",
        "address",
        "device_id",
        "cameras_note",
        "telegram_chat_id",
        "telegram_bot",
        "owner_name",
        "email",
        "password",
        "onboarded_at",
        "active",
        "notes",
      ],
      [
        "Akula Jubanovyh",
        "akula-jubanovyh",
        "Aktobe",
        "street",
        "d4:e8:53:8c:f1:c5",
        "Entrance",
        "-100",
        "@hostai_bot",
        "Manager",
        "owner@example.com",
        "secret",
        "2026-11-05",
        "true",
        "pilot",
      ],
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({
      email: "owner@example.com",
      venueId: "akula-jubanovyh",
      password: "secret",
      name: "Manager",
      active: true,
    });
  });

  test("accepts legacy name header and spaced telegram titles", () => {
    const rows = parseSheetValues([
      ["email", "venue_id", "password", "name", "active", "telegram bot", "telegram chat"],
      ["a@b.c", "v1", "p", "Ann", "true", "x", "y"],
    ]);
    expect(rows[0]?.name).toBe("Ann");
    expect(rows[0]?.venueId).toBe("v1");
  });
});
