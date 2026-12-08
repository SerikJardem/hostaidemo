import { createSign } from "crypto";
import {
  GOOGLE_SERVICE_ACCOUNT_JSON,
  OWNERS_JSON,
  OWNERS_SHEET_ID,
  OWNERS_SHEET_RANGE,
} from "./config";

export interface OwnerRecord {
  email: string;
  venueId: string;
  password: string;
  name: string;
  active: boolean;
}

type Cache = { at: number; rows: OwnerRecord[] };
let cache: Cache | null = null;
const CACHE_MS = 5 * 60 * 1000;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Normalize header cells: "Telegram Chat" / "telegram_chat_id" → "telegram_chat_id". */
export function normalizeHeader(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s/-]+/g, "_");
}

function parseRows(raw: unknown[]): OwnerRecord[] {
  const out: OwnerRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const email = normalizeEmail(String(o.email ?? o.Email ?? ""));
    const venueId = String(o.venue_id ?? o.venueId ?? o.VenueId ?? "").trim();
    const password = String(o.password ?? o.Password ?? "");
    const name = String(o.name ?? o.Name ?? o.owner_name ?? email).trim() || email;
    const activeRaw = o.active ?? o.Active ?? true;
    const active =
      typeof activeRaw === "boolean"
        ? activeRaw
        : !["0", "false", "no", "inactive", "off"].includes(String(activeRaw).trim().toLowerCase());
    if (!email || !venueId || !password) continue;
    out.push({ email, venueId, password, name, active });
  }
  return out;
}

function colIndex(header: string[], aliases: string[], fallback: number): number {
  for (const alias of aliases) {
    const i = header.indexOf(alias);
    if (i >= 0) return i;
  }
  return fallback;
}

/** Auth-only parse. Ops columns (city, address, device_id, telegram_*, …) are ignored here. */
export function parseSheetValues(values: string[][]): OwnerRecord[] {
  if (!values.length) return [];
  const header = values[0].map(normalizeHeader);
  const hasHeader = header.includes("email") && header.includes("venue_id");
  const rows = hasHeader ? values.slice(1) : values;
  const emailI = hasHeader ? colIndex(header, ["email"], 0) : 0;
  const venueI = hasHeader ? colIndex(header, ["venue_id"], 1) : 1;
  const passI = hasHeader ? colIndex(header, ["password"], 2) : 2;
  const nameI = hasHeader ? colIndex(header, ["owner_name", "name"], 3) : 3;
  const activeI = hasHeader ? colIndex(header, ["active"], 4) : 4;
  return parseRows(
    rows.map((r) => ({
      email: r[emailI] ?? "",
      venue_id: r[venueI] ?? "",
      password: r[passI] ?? "",
      name: r[nameI] ?? "",
      active: r[activeI] ?? "true",
    })),
  );
}

async function googleAccessToken(): Promise<string> {
  const raw = GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON missing");
  const sa = JSON.parse(raw) as {
    client_email: string;
    private_key: string;
    token_uri?: string;
  };
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: sa.token_uri || "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  ).toString("base64url");
  const unsigned = `${header}.${claim}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(sa.private_key, "base64url");
  const jwt = `${unsigned}.${signature}`;
  const res = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error(`Google token failed (${res.status})`);
  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) throw new Error("Google token missing access_token");
  return body.access_token;
}

function sheetTab(): string {
  const bang = OWNERS_SHEET_RANGE.indexOf("!");
  return (bang >= 0 ? OWNERS_SHEET_RANGE.slice(0, bang) : "owners") || "owners";
}

/** 0-based column index → A1 letters (0 → A, 26 → AA). */
export function columnLetters(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

async function fetchSheetGrid(token: string): Promise<string[][]> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${OWNERS_SHEET_ID}/values/${encodeURIComponent(OWNERS_SHEET_RANGE)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Sheet read failed (${res.status})`);
  const body = (await res.json()) as { values?: string[][] };
  return body.values ?? [];
}

async function putSheetCell(token: string, a1: string, value: string): Promise<void> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${OWNERS_SHEET_ID}/values/${encodeURIComponent(a1)}?valueInputOption=RAW`;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ range: a1, majorDimension: "ROWS", values: [[value]] }),
  });
  if (!res.ok) throw new Error(`Sheet write failed (${res.status})`);
}

async function loadFromSheet(): Promise<OwnerRecord[]> {
  const token = await googleAccessToken();
  return parseSheetValues(await fetchSheetGrid(token));
}

function rowIsActive(raw: string | undefined): boolean {
  return !["0", "false", "no", "inactive", "off"].includes(String(raw ?? "true").trim().toLowerCase());
}

/**
 * Replace the password cell for every active owners-sheet row with this email.
 * Does not rewrite the rest of the row. Returns false when no active row matches.
 */
export async function setOwnerPassword(email: string, password: string): Promise<boolean> {
  if (!OWNERS_SHEET_ID || !GOOGLE_SERVICE_ACCOUNT_JSON) {
    throw new Error("owners sheet is not configured");
  }
  const want = normalizeEmail(email);
  const token = await googleAccessToken();
  const values = await fetchSheetGrid(token);
  if (!values.length) return false;
  const header = values[0].map(normalizeHeader);
  const hasHeader = header.includes("email") && header.includes("venue_id");
  const emailI = hasHeader ? colIndex(header, ["email"], 0) : 0;
  const passI = hasHeader ? colIndex(header, ["password"], 2) : 2;
  const activeI = hasHeader ? colIndex(header, ["active"], 4) : 4;
  const rows: number[] = [];
  for (let i = hasHeader ? 1 : 0; i < values.length; i++) {
    const row = values[i] ?? [];
    if (normalizeEmail(row[emailI] ?? "") !== want) continue;
    if (!rowIsActive(row[activeI])) continue;
    rows.push(i + 1);
  }
  if (!rows.length) return false;
  const col = columnLetters(passI);
  const tab = sheetTab();
  for (const sheetRow of rows) {
    await putSheetCell(token, `${tab}!${col}${sheetRow}`, password);
  }
  cache = null;
  return true;
}

async function loadOwnersUncached(): Promise<OwnerRecord[]> {
  if (OWNERS_SHEET_ID && GOOGLE_SERVICE_ACCOUNT_JSON) {
    try {
      return await loadFromSheet();
    } catch (err) {
      console.error("owners sheet load failed, falling back to OWNERS_JSON", err);
    }
  }
  if (OWNERS_JSON) {
    try {
      const parsed = JSON.parse(OWNERS_JSON) as unknown[];
      return parseRows(parsed);
    } catch (err) {
      console.error("OWNERS_JSON parse failed", err);
    }
  }
  return [];
}

export function clearOwnerCache(): void {
  cache = null;
}

export async function listOwners(): Promise<OwnerRecord[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows;
  const rows = await loadOwnersUncached();
  cache = { at: Date.now(), rows };
  return rows;
}

export async function authenticateOwner(
  email: string,
  password: string,
): Promise<OwnerRecord | null> {
  const want = normalizeEmail(email);
  const rows = await listOwners();
  const match = rows.find((r) => r.email === want && r.active);
  if (!match) return null;
  if (match.password !== password) return null;
  return match;
}
