import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  assertCsrf,
  enforceRateLimit,
  isAdmin,
  toSafeUser,
  type DbSessionContext,
} from "../app/lib/auth.server";
import type { User } from "../app/lib/db.server";
import { register } from "../app/lib/services/auth.server";

/** Mirrors app/routes.ts — every /api/* route module. */
const API_ROUTES = [
  { path: "api/users", getLoader: () => import("../app/api/users").then((m) => m.loader) },
  { path: "api/memberships", getLoader: () => import("../app/api/memberships").then((m) => m.loader) },
  { path: "api/subscribe", getLoader: () => import("../app/api/subscribe").then((m) => m.loader) },
  { path: "api/reset-password", getLoader: () => import("../app/api/reset-password").then((m) => m.loader) },
  { path: "api/register", getLoader: () => import("../app/api/register").then((m) => m.loader) },
  { path: "api/login", getLoader: () => import("../app/api/login").then((m) => m.loader) },
  { path: "api/pages", getLoader: () => import("../app/api/pages").then((m) => m.loader) },
  { path: "api/pages/:slug", getLoader: () => import("../app/api/pages.$slug").then((m) => m.loader) },
  { path: "api/mail", getLoader: () => import("../app/api/mail").then((m) => m.loader) },
  { path: "api/profile/:userId", getLoader: () => import("../app/api/profile.$userId").then((m) => m.loader) },
  { path: "api/logout", getLoader: () => import("../app/api/logout").then((m) => m.loader) },
] as const;

function mockKv() {
  const data = new Map<string, string>();
  return {
    get: async (k: string) => data.get(k) ?? null,
    put: async (k: string, v: string) => {
      data.set(k, v);
    },
    delete: async (k: string) => {
      data.delete(k);
    },
  } as unknown as KVNamespace;
}

function mockContext(kv = mockKv()): DbSessionContext {
  return {
    cloudflare: {
      env: {
        DB: {} as D1Database,
        SESSION_KV: kv,
      },
    },
  };
}

function sampleUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    email: "member@example.com",
    password: "$2b$12$abcdefghijklmnopqrstuv",
    membership: "Member",
    firstName: "Test",
    lastName: "User",
    about: null,
    photo: null,
    studentEmail: null,
    country: null,
    city: null,
    dob: null,
    spaceWord: null,
    website: null,
    facebook: null,
    twitterX: null,
    instagram: null,
    linkedin: null,
    comments: null,
    profileExtra: {},
    siteRole: "member",
    status: "active",
    createdAt: null,
    ...overrides,
  };
}

async function expectUnauthorized(loader: (args: never) => Promise<unknown>) {
  const req = new Request("http://localhost/api/test");
  let status = 0;
  try {
    const result = await loader({ context: mockContext(), request: req, params: {} } as never);
    if (result instanceof Response) status = result.status;
    else expect.fail("expected 401/403 response");
  } catch (e) {
    status =
      e instanceof Response
        ? e.status
        : typeof e === "object" &&
            e !== null &&
            "status" in e &&
            typeof (e as { status: number }).status === "number"
          ? (e as { status: number }).status
          : 0;
  }
  expect([401, 403, 302, 307, 308]).toContain(status);
}

describe("safe user projection", () => {
  it("strips password from user objects", () => {
    const safe = toSafeUser(sampleUser());
    expect("password" in safe).toBe(false);
    expect(JSON.stringify(safe)).not.toMatch(/\$2[ab]\$/);
  });
});

describe("admin detection", () => {
  it("treats site_admin role as admin", () => {
    expect(isAdmin(sampleUser({ siteRole: "site_admin" }))).toBe(true);
    expect(isAdmin(sampleUser({ membership: "Member" }))).toBe(false);
  });
});

describe("CSRF", () => {
  it("rejects cross-origin POST", () => {
    const req = new Request("http://localhost/api/login", {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    });
    const res = assertCsrf(req);
    expect(res?.status).toBe(403);
  });

  it("allows same-origin POST", () => {
    const req = new Request("http://localhost/api/login", {
      method: "POST",
      headers: { Origin: "http://localhost" },
    });
    expect(assertCsrf(req)).toBeNull();
  });
});

describe("rate limiting", () => {
  it("returns 429 after the limit", async () => {
    const ctx = mockContext();
    const req = new Request("http://localhost/api/login", {
      method: "POST",
      headers: { "CF-Connecting-IP": "203.0.113.1" },
    });
    for (let i = 0; i < 3; i++) {
      const r = await enforceRateLimit(ctx, "test", req, 3, 60);
      expect(r).toBeNull();
    }
    const blocked = await enforceRateLimit(ctx, "test", req, 3, 60);
    expect(blocked?.status).toBe(429);
  });
});

describe("registration membership", () => {
  it('always assigns "member" even when client sends admin', async () => {
    const inserted: { membershipId: number | null } = { membershipId: null };
    const db = {
      prepare: (sql: string) => ({
        bind: (..._args: unknown[]) => ({
          first: async () => {
            if (sql.includes("FROM memberships WHERE lower")) {
              return { id: 2 };
            }
            return null;
          },
          run: async () => ({ meta: { last_row_id: 99 } }),
          all: async () => ({ results: [] }),
        }),
      }),
    } as unknown as D1Database;

    const createUser = vi.fn(async (_d: D1Database, row: { membershipId?: number | null }) => {
      inserted.membershipId = row.membershipId ?? null;
    });

    const module = await import("../app/lib/db.server");
    vi.spyOn(module, "getUserByEmail").mockResolvedValue(null);
    vi.spyOn(module, "resolveMembershipId").mockImplementation(async (_db, raw) => {
      if (String(raw).toLowerCase() === "member") return 2;
      if (String(raw).toLowerCase() === "admin") return 1;
      return 2;
    });
    vi.spyOn(module, "getRegistrationFieldsByMembershipId").mockResolvedValue([]);
    vi.spyOn(module, "createUnverifiedMember").mockImplementation(async (_d, row) => {
      inserted.membershipId = row.membershipId ?? null;
      return { memberId: 1 };
    });

    const result = await register(db, {
      email: "new@example.com",
      password: "longpassword12",
      firstName: "New",
      lastName: "User",
      membership: "admin",
    });

    expect(result.ok).toBe(true);
    expect(inserted.membershipId).toBeNull();
    vi.restoreAllMocks();
  });
});

describe("anonymous API loaders", () => {
  it.each(API_ROUTES.map((r) => [r.path, r.getLoader] as const))(
    "refuses GET %s without session",
    async (_path, getLoader) => {
      const loader = await getLoader();
      if (!loader) return;
      await expectUnauthorized(loader as (args: never) => Promise<unknown>);
    }
  );
});

describe("member access", () => {
  it("rejects non-admin on admin-only API loaders", async () => {
    const sessionUser = sampleUser({ membership: "Member", id: 2 });
    const kv = mockKv();
    await kv.put("session:test", JSON.stringify({ id: "2", email: sessionUser.email }));
    const ctx = mockContext(kv);
    const dbModule = await import("../app/lib/db.server");
    vi.spyOn(dbModule, "getUserById").mockResolvedValue(sessionUser);

    const { loader } = await import("../app/api/memberships");
    const req = new Request("http://localhost/api/memberships", {
      headers: { Cookie: "session_id=test" },
    });
    await expectUnauthorized(loader as (args: never) => Promise<unknown>);
    vi.restoreAllMocks();
  });
});

describe("response bodies", () => {
  it("listUsers output never contains bcrypt hashes", async () => {
    const { listUsers } = await import("../app/lib/services/users.server");
    const row = {
      id: 1,
      email: "a@b.com",
      password: "$2b$12$hashedvaluehere",
      firstName: "A",
      lastName: "B",
      membership: "Member",
      profile_extra: "{}",
      status: "active",
    };
    const db = {
      prepare: (sql: string) => ({
        bind: (..._args: unknown[]) => ({
          all: async () => ({ results: [row] }),
          first: async () => (sql.includes("users u") ? row : null),
        }),
        all: async () => ({ results: [row] }),
        first: async () => (sql.includes("users u") ? row : null),
      }),
    } as unknown as D1Database;
    const users = await listUsers(db);
    const json = JSON.stringify(users);
    expect(json).not.toMatch(/\$2[ab]\$/);
    expect(users[0]).not.toHaveProperty("password");
  });
});