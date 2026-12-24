import { describe, expect, test } from "bun:test";
import { placeTourCard } from "../src/lib/tour-place";

describe("tour card placement", () => {
  test("sidebar hint stays in the sidebar, under the menu", () => {
    const tip = placeTourCard({ top: 80, left: 8, width: 240, height: 220 }, 1440, 900);
    expect(tip.left + tip.width).toBeLessThanOrEqual(256);
    expect(tip.top).toBeGreaterThanOrEqual(80 + 220);
    expect(tip.top).toBeLessThan(400);
  });

  test("a hint under the top tabs drops to the bottom instead of covering the numbers", () => {
    const tip = placeTourCard({ top: 8, left: 8, width: 360, height: 48 }, 390, 844);
    expect(tip.top).toBeGreaterThan(600);
  });

  test("a hint beside a control lower on the page stays next to that control", () => {
    const tip = placeTourCard({ top: 420, left: 280, width: 220, height: 40 }, 1440, 900);
    expect(tip.top).toBe(420 + 40 + 12);
    expect(tip.left).toBe(280);
  });
});
