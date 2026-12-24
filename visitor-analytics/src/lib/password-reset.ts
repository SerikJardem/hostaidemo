import { randomInt } from "crypto";
import type { OwnerRecord } from "./owners";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export function generateOwnerPassword(length = 12): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

export type ResetResult = "unconfigured" | "unknown" | "sent" | "failed";

/**
 * Replace an active owner's password and email the new one.
 * If the letter cannot be sent, the previous password is written back.
 */
export async function resetOwnerPassword(input: {
  email: string;
  mailConfigured: boolean;
  owners: OwnerRecord[];
  nextPassword?: string;
  send: (owner: OwnerRecord, password: string) => Promise<void>;
  writePassword: (email: string, password: string) => Promise<boolean>;
}): Promise<ResetResult> {
  if (!input.mailConfigured) return "unconfigured";
  const want = input.email.trim().toLowerCase();
  const owner = input.owners.find((row) => row.email === want && row.active);
  if (!owner) return "unknown";
  const next = input.nextPassword || generateOwnerPassword();
  const wrote = await input.writePassword(owner.email, next);
  if (!wrote) return "unknown";
  try {
    await input.send(owner, next);
  } catch {
    try {
      await input.writePassword(owner.email, owner.password);
    } catch {
      /* the new password is already in the sheet; the letter did not go out */
    }
    return "failed";
  }
  return "sent";
}
