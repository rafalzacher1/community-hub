import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  activateMembership,
  createPendingMembership,
  listMembershipHistory,
  markMembershipRenewed,
  runMembershipLapseCron,
  transitionStatus,
} from "../app/lib/membership/status.server";

type MemRow = {
  id: number;
  member_id: number;
  type_id: number;
  status: string;
  joined_at: string | null;
  current_period_start: string | null;
  expires_at: string | null;
  approved_by: number | null;
  approved_at: string | null;
  suspended_reason: string | null;
  ended_at: string | null;
};

type TypeRow = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  period_months: number | null;
  renewal_mode: string;
  fixed_renewal_month_day: string | null;
  grace_days: number;
  requires_approval: number;
  is_public: number;
  price_minor: number | null;
  currency: string;
  sort_order: number;
  archived_at: string | null;
};

function createMembershipD1Mock() {
  let memId = 0;
  let histId = 0;
  const types = new Map<number, TypeRow>([
    [
      1,
      {
        id: 1,
        name: "Monthly",
        slug: "monthly",
        description: null,
        period_months: 1,
        renewal_mode: "rolling",
        fixed_renewal_month_day: null,
        grace_days: 3,
        requires_approval: 0,
        is_public: 1,
        price_minor: null,
        currency: "GBP",
        sort_order: 0,
        archived_at: null,
      },
    ],
    [
      2,
      {
        id: 2,
        name: "Annual",
        slug: "annual",
        description: null,
        period_months: 12,
        renewal_mode: "fixed_date",
        fixed_renewal_month_day: "06-15",
        grace_days: 7,
        requires_approval: 1,
        is_public: 1,
        price_minor: null,
        currency: "GBP",
        sort_order: 1,
        archived_at: null,
      },
    ],
  ]);
  const memberships = new Map<number, MemRow>();
  const history: {
    id: number;
    membership_id: number;
    from_status: string | null;
    to_status: string;
    reason: string;
    at: string;
  }[] = [];

  const handler = (sql: string, args: unknown[] = []) => ({
          async run() {
            if (sql.includes("INSERT INTO memberships") && sql.includes("pending")) {
              memId += 1;
              const row: MemRow = {
                id: memId,
                member_id: Number(args[0]),
                type_id: Number(args[1]),
                status: "pending",
                joined_at: String(args[2]),
                current_period_start: null,
                expires_at: null,
                approved_by: null,
                approved_at: null,
                suspended_reason: null,
                ended_at: null,
              };
              memberships.set(memId, row);
              return { meta: { last_row_id: memId, changes: 1 } };
            }
            if (sql.includes("UPDATE memberships SET status")) {
              const id = Number(args[7]);
              const row = memberships.get(id);
              if (!row) return { meta: { changes: 0 } };
              row.status = String(args[0]);
              row.current_period_start = args[1] as string | null;
              row.expires_at = args[2] as string | null;
              row.approved_by = args[3] as number | null;
              row.approved_at = args[4] as string | null;
              row.suspended_reason = args[5] as string | null;
              memberships.set(id, row);
              return { meta: { changes: 1 } };
            }
            if (sql.includes("INSERT INTO membership_history")) {
              histId += 1;
              history.push({
                id: histId,
                membership_id: Number(args[0]),
                from_status: args[1] as string | null,
                to_status: String(args[2]),
                reason: String(args[3]),
                at: String(args[5]),
              });
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 0 } };
          },
          async first<T>() {
            if (sql.includes("FROM membership_types WHERE id")) {
              const id = Number(args[0]);
              return types.get(id) as T;
            }
            if (sql.includes("FROM memberships WHERE id")) {
              const id = Number(args[0]);
              const row = memberships.get(id);
              return row as T;
            }
            return null;
          },
          async all<T>() {
            if (sql.includes("FROM memberships ms")) {
              const rows = [...memberships.values()]
                .filter((m) => m.status === "active" && m.expires_at)
                .map((m) => ({
                  id: m.id,
                  status: m.status,
                  expires_at: m.expires_at,
                  grace_days: types.get(m.type_id)?.grace_days ?? 0,
                }));
              return { results: rows as T[] };
            }
            if (sql.includes("FROM membership_history")) {
              const id = Number(args[0]);
              return {
                results: history.filter((h) => h.membership_id === id) as T[],
              };
            }
            return { results: [] as T[] };
          },
  });

  const db = {
    prepare(sql: string) {
      const bound = handler(sql);
      return {
        bind: (...args: unknown[]) => handler(sql, args),
        run: bound.run,
        first: bound.first,
        all: bound.all,
      };
    },
  } as unknown as D1Database;

  return { db, memberships, history };
}

describe("membership status engine", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-01-01T00:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("pending → active → lapsed → active with history", async () => {
    const { db } = createMembershipD1Mock();
    const pending = await createPendingMembership(db, { memberId: 10, typeId: 1 });
    expect(pending.ok).toBe(true);
    const id = pending.ok ? pending.membershipId : 0;

    const active = await activateMembership(db, { membershipId: id, actorId: 99 });
    expect(active.ok && active.toStatus).toBe("active");

    vi.setSystemTime(new Date("2025-03-01T00:00:00.000Z"));
    const cron1 = await runMembershipLapseCron(db);
    expect(cron1.lapsed).toBe(1);

    const renewed = await markMembershipRenewed(db, { membershipId: id, actorId: 1 });
    expect(renewed.ok && renewed.toStatus).toBe("active");

    const hist = await listMembershipHistory(db, id);
    expect(hist.map((h) => h.to_status)).toEqual(["pending", "active", "lapsed", "active"]);
  });

  it("cron run twice is idempotent", async () => {
    const { db, memberships } = createMembershipD1Mock();
    const pending = await createPendingMembership(db, { memberId: 1, typeId: 1 });
    if (!pending.ok) throw new Error("setup");
    await activateMembership(db, { membershipId: pending.membershipId, actorId: 1 });
    vi.setSystemTime(new Date("2025-03-01T00:00:00.000Z"));
    const first = await runMembershipLapseCron(db);
    const second = await runMembershipLapseCron(db);
    expect(first.lapsed).toBe(1);
    expect(second.lapsed).toBe(0);
    const row = memberships.get(pending.membershipId);
    expect(row?.status).toBe("lapsed");
  });

  it("fixed-date renewal sets a future expiry on renew", async () => {
    const { db } = createMembershipD1Mock();
    const pending = await createPendingMembership(db, { memberId: 2, typeId: 2 });
    if (!pending.ok) throw new Error("setup");
    const active = await activateMembership(db, { membershipId: pending.membershipId, actorId: 1 });
    expect(active.ok).toBe(true);
    if (active.ok) {
      expect(active.after.expiresAt).toBe("2025-06-15T23:59:59.999Z");
    }
    vi.setSystemTime(new Date("2026-07-01T00:00:00.000Z"));
    await transitionStatus(db, {
      membershipId: pending.membershipId,
      toStatus: "lapsed",
      reason: "test",
    });
    const renewed = await markMembershipRenewed(db, { membershipId: pending.membershipId, actorId: 1 });
    expect(renewed.ok).toBe(true);
    if (renewed.ok) {
      expect(renewed.after.expiresAt).toBe("2027-06-15T23:59:59.999Z");
    }
  });
});