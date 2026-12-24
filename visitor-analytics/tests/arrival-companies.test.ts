import { describe, expect, test } from "bun:test";
import { buildArrivalCompanies, buildSocial, SOCIAL_HORECA, type GuestRow, type VisitRow } from "../src/lib/analytics";

const from = new Date("2026-12-01T01:00:00.000Z");
const to = new Date("2026-12-31T00:59:59.000Z");

function guest(id: string, employee = false): GuestRow {
  return {
    id,
    venueId: "v",
    refCode: id,
    name: id,
    hasCustomName: false,
    photoUrl: null,
    comment: "",
    isEmployee: employee,
    employeeSetBy: null,
    employeeSetAt: null,
    firstSeenAt: new Date("2026-01-01T00:00:00Z"),
    createdAt: new Date("2026-01-01T00:00:00Z"),
    etalonCount: 1,
    gender: null,
    ageRange: null,
  };
}

function visit(id: string, guestId: string, iso: string): VisitRow {
  return { id, guestId, venueId: "v", enteredAt: new Date(iso) };
}

function guestsOf(...ids: string[]): Map<string, GuestRow> {
  return new Map(ids.map((id) => [id, guest(id)]));
}

describe("arrival companies", () => {
  test("four people inside one minute are one company, with no single connector", () => {
    const guests = guestsOf("a", "b", "c", "d");
    const visits = [
      visit("1", "a", "2026-12-08T15:00:00.000Z"),
      visit("2", "b", "2026-12-08T15:00:10.000Z"),
      visit("3", "c", "2026-12-08T15:00:25.000Z"),
      visit("4", "d", "2026-12-08T15:00:40.000Z"),
    ];
    const companies = buildArrivalCompanies(visits, guests, from, to);
    expect(companies).toHaveLength(1);
    expect(companies[0].members.map((m) => m.id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(companies[0].spanSeconds).toBe(40);
    expect(companies[0].influencerId).toBeNull();
    expect(companies[0].members.every((m) => m.reach === 3)).toBe(true);
  });

  test("a doorway chain longer than a minute is not a company", () => {
    const guests = guestsOf("a", "b", "c", "d");
    const visits = [
      visit("1", "a", "2026-12-08T15:00:00.000Z"),
      visit("2", "b", "2026-12-08T15:00:30.000Z"),
      visit("3", "c", "2026-12-08T15:01:10.000Z"),
      visit("4", "d", "2026-12-08T15:01:40.000Z"),
    ];
    expect(buildArrivalCompanies(visits, guests, from, to)).toHaveLength(0);
  });

  test("the guest who joins two companies is the connector and ranks higher", () => {
    const guests = guestsOf("hub", "b", "c", "d", "e");
    const visits = [
      visit("1", "hub", "2026-12-08T15:00:00.000Z"),
      visit("2", "b", "2026-12-08T15:00:08.000Z"),
      visit("3", "c", "2026-12-08T15:00:16.000Z"),
      visit("4", "hub", "2026-12-09T16:00:00.000Z"),
      visit("5", "d", "2026-12-09T16:00:05.000Z"),
      visit("6", "e", "2026-12-09T16:00:12.000Z"),
    ];
    const companies = buildArrivalCompanies(visits, guests, from, to);
    expect(companies).toHaveLength(2);
    for (const company of companies) {
      expect(company.influencerId).toBe("hub");
      expect(company.members[0].id).toBe("hub");
      expect(company.members[0].reach).toBe(4);
      expect(company.members[0].companies).toBe(2);
      expect(company.members.slice(1).every((m) => m.reach === 2)).toBe(true);
    }
  });

  test("the same company on a second night stays one company", () => {
    const guests = guestsOf("a", "b", "c");
    const visits = [
      visit("1", "a", "2026-12-08T15:00:00.000Z"),
      visit("2", "b", "2026-12-08T15:00:10.000Z"),
      visit("3", "c", "2026-12-08T15:00:20.000Z"),
      visit("4", "a", "2026-12-10T15:00:00.000Z"),
      visit("5", "b", "2026-12-10T15:00:04.000Z"),
      visit("6", "c", "2026-12-10T15:00:09.000Z"),
    ];
    const companies = buildArrivalCompanies(visits, guests, from, to);
    expect(companies).toHaveLength(1);
    expect(companies[0].dates).toEqual(["2026-12-10", "2026-12-08"]);
    expect(companies[0].members.every((m) => m.companies === 1)).toBe(true);
  });

  test("staff and a later re-entry do not create a company", () => {
    const guests = guestsOf("a", "b", "c", "staff");
    guests.set("staff", guest("staff", true));
    const visits = [
      visit("1", "a", "2026-12-08T15:00:00.000Z"),
      visit("2", "b", "2026-12-08T15:00:10.000Z"),
      visit("3", "staff", "2026-12-08T15:00:12.000Z"),
      visit("4", "a", "2026-12-08T18:00:00.000Z"),
      visit("5", "c", "2026-12-08T18:00:05.000Z"),
      visit("6", "staff", "2026-12-08T18:00:08.000Z"),
    ];
    expect(buildArrivalCompanies(visits, guests, from, to)).toHaveLength(0);
  });

  test("the social response carries companies beside recurring pairs", () => {
    const guests = guestsOf("hub", "b", "c");
    const visits = [
      visit("1", "hub", "2026-12-08T15:00:00.000Z"),
      visit("2", "b", "2026-12-08T15:00:08.000Z"),
      visit("3", "c", "2026-12-08T15:00:16.000Z"),
    ];
    const social = buildSocial(visits, guests, "2026-12-01", "2026-12-31", [], "ru", SOCIAL_HORECA);
    expect(social.companyCount).toBe(1);
    expect(social.companies[0].influencerId).toBeNull();
    expect(social.pairCount).toBe(0);
  });
});
