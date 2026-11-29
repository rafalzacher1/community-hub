import { describe, it, expect, vi, afterEach } from "vitest";
import { register, registerFromBody } from "../app/lib/services/auth.server";
import { isAdmin, MIN_PASSWORD_LENGTH } from "../app/lib/auth.server";
import * as db from "../app/lib/db.server";

describe("registration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects passwords shorter than minimum length", async () => {
    const dbStub = {} as D1Database;
    const result = await register(dbStub, {
      email: "a@example.com",
      password: "short",
      firstName: "A",
      lastName: "B",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(String(MIN_PASSWORD_LENGTH));
  });

  it('registerFromBody ignores membership "admin" and assigns member id', async () => {
    const inserted: { membershipId: number | null } = { membershipId: null };
    const dbStub = {} as D1Database;

    vi.spyOn(db, "getUserByEmail").mockResolvedValue(null);
    vi.spyOn(db, "resolveMembershipId").mockImplementation(async (_d, raw) => {
      if (String(raw).toLowerCase() === "member") return 2;
      if (String(raw).toLowerCase() === "admin") return 1;
      return 2;
    });
    vi.spyOn(db, "getRegistrationFieldsByMembershipId").mockResolvedValue([]);
    vi.spyOn(db, "createUnverifiedMember").mockImplementation(async (_d, row) => {
      inserted.membershipId = row.membershipId ?? null;
      return { memberId: 1 };
    });

    const result = await registerFromBody(dbStub, {
      email: "new@example.com",
      password: "validpassword12",
      firstName: "New",
      lastName: "User",
      membership: "admin",
    });
    expect(result.ok).toBe(true);
    expect(inserted.membershipId).toBeNull();
    expect(isAdmin({ membership: "Member" })).toBe(false);
  });
});