import { describe, expect, test } from "bun:test";
import { columnLetters } from "../src/lib/owners";
import { passwordResetMessage } from "../src/lib/owner-mail";
import { generateOwnerPassword, resetOwnerPassword } from "../src/lib/password-reset";
import type { OwnerRecord } from "../src/lib/owners";

const owner: OwnerRecord = {
  email: "nesterovich.a.00@gmail.com",
  venueId: "hookahplace-estet-2",
  password: "old-secret",
  name: "Estet Owner",
  active: true,
};

describe("owner password reset", () => {
  test("column letters", () => {
    expect(columnLetters(0)).toBe("A");
    expect(columnLetters(10)).toBe("K");
    expect(columnLetters(25)).toBe("Z");
    expect(columnLetters(26)).toBe("AA");
  });

  test("password avoids ambiguous characters", () => {
    const password = generateOwnerPassword();
    expect(password).toHaveLength(12);
    expect(password).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/);
  });

  test("unknown email does not write or send", async () => {
    let writes = 0;
    let sends = 0;
    const result = await resetOwnerPassword({
      email: "missing@example.com",
      mailConfigured: true,
      owners: [owner],
      send: async () => {
        sends += 1;
      },
      writePassword: async () => {
        writes += 1;
        return true;
      },
    });
    expect(result).toBe("unknown");
    expect(writes).toBe(0);
    expect(sends).toBe(0);
  });

  test("a sent letter keeps the new password", async () => {
    const written: string[] = [];
    const result = await resetOwnerPassword({
      email: "Nesterovich.A.00@gmail.com",
      mailConfigured: true,
      owners: [owner],
      nextPassword: "FreshPass99",
      send: async (row, password) => {
        expect(row.email).toBe(owner.email);
        expect(password).toBe("FreshPass99");
      },
      writePassword: async (_email, password) => {
        written.push(password);
        return true;
      },
    });
    expect(result).toBe("sent");
    expect(written).toEqual(["FreshPass99"]);
  });

  test("a failed letter restores the previous password", async () => {
    const written: string[] = [];
    const result = await resetOwnerPassword({
      email: owner.email,
      mailConfigured: true,
      owners: [owner],
      nextPassword: "FreshPass99",
      send: async () => {
        throw new Error("smtp down");
      },
      writePassword: async (_email, password) => {
        written.push(password);
        return true;
      },
    });
    expect(result).toBe("failed");
    expect(written).toEqual(["FreshPass99", "old-secret"]);
  });

  test("the letter contains the new password and the login address", () => {
    const message = passwordResetMessage({
      to: owner.email,
      name: owner.name,
      password: "FreshPass99",
      from: "sj@hostai.kz",
    });
    expect(message).toContain("To: nesterovich.a.00@gmail.com");
    expect(message).toContain("HostAI <sj@hostai.kz>");
    expect(message).toContain("FreshPass99");
    expect(message).toContain("https://www.hostai.kz/analytics/login");
    expect(message).not.toContain("old-secret");
  });
});
