/**
 * Membership status engine — single owner of member `memberships` lifecycle transitions.
 * Sibling signup/approval flows should call the exported helpers below (not raw SQL).
 */

import { AuditAction, writeAudit } from "../audit.server";
import type { AuditHashEnv } from "../audit.server";
import type { MembershipRecordStatus } from "../permissions";
import {
  computePeriodEnd,
  defaultClock,
  isPastGrace,
  utcIso,
  type ClockFn,
} from "./dates.server";
import type { MembershipRecordRow, MembershipTypeRow, TransitionResult } from "./types";

export type { MembershipTypeRow, MembershipRecordRow, TransitionResult } from "./types";
export {
  computePeriodEnd,
  addMonthsUtc,
  nextFixedRenewalDate,
  isPastGrace,
  gracePeriodEnd,
  parseMonthDay,
} from "./dates.server";

type D1Result = { meta: { last_row_id: number | undefined; changes: number } };

function mapTypeRow(r: Record<string, unknown>): MembershipTypeRow {
  return {
    id: Number(r.id),
    name: String(r.name),
    slug: String(r.slug),
    description: r.description != null ? String(r.description) : null,
    periodMonths: r.period_months != null ? Number(r.period_months) : null,
    renewalMode: String(r.renewal_mode) === "fixed_date" ? "fixed_date" : "rolling",
    fixedRenewalMonthDay:
      r.fixed_renewal_month_day != null ? String(r.fixed_renewal_month_day) : null,
    graceDays: Number(r.grace_days ?? 0),
    requiresApproval: Boolean(r.requires_approval),
    isPublic: Boolean(r.is_public),
    priceMinor: r.price_minor != null ? Number(r.price_minor) : null,
    currency: String(r.currency ?? "GBP"),
    sortOrder: Number(r.sort_order ?? 0),
    archivedAt: r.archived_at != null ? String(r.archived_at) : null,
  };
}

function mapRecordRow(r: Record<string, unknown>): MembershipRecordRow {
  return {
    id: Number(r.id),
    memberId: Number(r.member_id),
    typeId: Number(r.type_id),
    status: String(r.status) as MembershipRecordStatus,
    joinedAt: r.joined_at != null ? String(r.joined_at) : null,
    currentPeriodStart: r.current_period_start != null ? String(r.current_period_start) : null,
    expiresAt: r.expires_at != null ? String(r.expires_at) : null,
    approvedBy: r.approved_by != null ? Number(r.approved_by) : null,
    approvedAt: r.approved_at != null ? String(r.approved_at) : null,
    suspendedReason: r.suspended_reason != null ? String(r.suspended_reason) : null,
    endedAt: r.ended_at != null ? String(r.ended_at) : null,
  };
}

function snapshotRecord(row: MembershipRecordRow): Record<string, unknown> {
  return {
    id: row.id,
    memberId: row.memberId,
    typeId: row.typeId,
    status: row.status,
    joinedAt: row.joinedAt,
    currentPeriodStart: row.currentPeriodStart,
    expiresAt: row.expiresAt,
    approvedBy: row.approvedBy,
    approvedAt: row.approvedAt,
  };
}

export async function getMembershipTypeById(db: D1Database, id: number): Promise<MembershipTypeRow | null> {
  const row = await db
    .prepare(
      `SELECT id, name, slug, description, period_months, renewal_mode, fixed_renewal_month_day,
              grace_days, requires_approval, is_public, price_minor, currency, sort_order, archived_at
       FROM membership_types WHERE id = ?`
    )
    .bind(id)
    .first<Record<string, unknown>>();
  return row ? mapTypeRow(row) : null;
}

export async function getMembershipRecordById(
  db: D1Database,
  membershipId: number
): Promise<MembershipRecordRow | null> {
  const row = await db
    .prepare(
      `SELECT id, member_id, type_id, status, joined_at, current_period_start, expires_at,
              approved_by, approved_at, suspended_reason, ended_at
       FROM memberships WHERE id = ? AND ended_at IS NULL`
    )
    .bind(membershipId)
    .first<Record<string, unknown>>();
  return row ? mapRecordRow(row) : null;
}

async function insertHistory(
  db: D1Database,
  membershipId: number,
  fromStatus: string | null,
  toStatus: string,
  reason: string,
  actorId: number | null
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO membership_history (membership_id, from_status, to_status, reason, actor_id, at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(membershipId, fromStatus, toStatus, reason, actorId, utcIso(new Date()), utcIso(new Date()))
    .run();
}

export type CreatePendingInput = {
  memberId: number;
  typeId: number;
  reason?: string;
};

/** Start a new membership in `pending` (e.g. signup awaiting approval). */
export async function createPendingMembership(
  db: D1Database,
  input: CreatePendingInput,
  clock: ClockFn = defaultClock
): Promise<TransitionResult> {
  const type = await getMembershipTypeById(db, input.typeId);
  if (!type || type.archivedAt) return { ok: false, error: "Membership type not found." };
  const now = utcIso(clock());
  const ins = await db
    .prepare(
      `INSERT INTO memberships (member_id, type_id, status, joined_at, created_at, updated_at)
       VALUES (?, ?, 'pending', ?, ?, ?)`
    )
    .bind(input.memberId, input.typeId, now, now, now)
    .run();
  const id = ins.meta.last_row_id != null ? Number(ins.meta.last_row_id) : 0;
  if (!id) return { ok: false, error: "Failed to create membership." };
  const reason = input.reason ?? "membership.created_pending";
  await insertHistory(db, id, null, "pending", reason, null);
  const after = await getMembershipRecordById(db, id);
  if (!after) return { ok: false, error: "Failed to load membership." };
  return {
    ok: true,
    membershipId: id,
    fromStatus: null,
    toStatus: "pending",
    before: {},
    after: snapshotRecord(after),
  };
}

export type ActivateInput = {
  membershipId: number;
  actorId?: number | null;
  reason?: string;
};

/** `pending` (or `lapsed`) → `active` with period dates. */
export async function activateMembership(
  db: D1Database,
  input: ActivateInput,
  clock: ClockFn = defaultClock
): Promise<TransitionResult> {
  return transitionStatus(
    db,
    {
      membershipId: input.membershipId,
      toStatus: "active",
      reason: input.reason ?? "membership.activated",
      actorId: input.actorId ?? null,
      setPeriodOnActivate: true,
    },
    clock
  );
}

export type TransitionStatusInput = {
  membershipId: number;
  toStatus: MembershipRecordStatus;
  reason: string;
  actorId?: number | null;
  suspendedReason?: string | null;
  /** When true, recompute period start/end from type (activation / renewal). */
  setPeriodOnActivate?: boolean;
};

export async function transitionStatus(
  db: D1Database,
  input: TransitionStatusInput,
  clock: ClockFn = defaultClock
): Promise<TransitionResult> {
  const current = await getMembershipRecordById(db, input.membershipId);
  if (!current) return { ok: false, error: "Membership not found." };
  const before = snapshotRecord(current);
  const fromStatus = current.status;
  if (fromStatus === input.toStatus && !input.setPeriodOnActivate) {
    return {
      ok: true,
      membershipId: current.id,
      fromStatus,
      toStatus: input.toStatus,
      before,
      after: before,
    };
  }

  const type = await getMembershipTypeById(db, current.typeId);
  if (!type) return { ok: false, error: "Membership type missing." };

  const now = clock();
  const nowIso = utcIso(now);
  let currentPeriodStart = current.currentPeriodStart;
  let expiresAt = current.expiresAt;
  let approvedAt = current.approvedAt;
  let approvedBy = current.approvedBy;

  if (input.toStatus === "active" && input.setPeriodOnActivate) {
    currentPeriodStart = nowIso;
    const end = computePeriodEnd(
      {
        periodMonths: type.periodMonths,
        renewalMode: type.renewalMode,
        fixedRenewalMonthDay: type.fixedRenewalMonthDay,
      },
      now
    );
    expiresAt = end ? utcIso(end) : null;
    if (fromStatus === "pending" && input.actorId != null) {
      approvedBy = input.actorId;
      approvedAt = nowIso;
    }
  }

  await db
    .prepare(
      `UPDATE memberships SET status = ?, current_period_start = ?, expires_at = ?,
              approved_by = ?, approved_at = ?, suspended_reason = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      input.toStatus,
      currentPeriodStart,
      expiresAt,
      approvedBy,
      approvedAt,
      input.toStatus === "suspended" ? input.suspendedReason ?? null : null,
      nowIso,
      input.membershipId
    )
    .run();

  await insertHistory(db, input.membershipId, fromStatus, input.toStatus, input.reason, input.actorId ?? null);

  const afterRow = await getMembershipRecordById(db, input.membershipId);
  if (!afterRow) return { ok: false, error: "Failed to reload membership." };
  const after = snapshotRecord(afterRow);
  return {
    ok: true,
    membershipId: input.membershipId,
    fromStatus,
    toStatus: input.toStatus,
    before,
    after,
  };
}

export type AdminAuditContext = {
  actorId: number;
  request?: Request;
  auditEnv?: AuditHashEnv;
};

export async function writeMembershipStatusAudit(
  db: D1Database,
  ctx: AdminAuditContext,
  transition: Extract<TransitionResult, { ok: true }>
): Promise<void> {
  if (!ctx.request) return;
  const { writeAuditFromRequest } = await import("../audit.server");
  await writeAuditFromRequest(
    db,
    ctx.request,
    {
      actorId: ctx.actorId,
      action: AuditAction.MEMBERSHIP_STATUS_CHANGED,
      entityType: "membership",
      entityId: transition.membershipId,
      before: transition.before,
      after: transition.after,
    },
    ctx.auditEnv ?? {}
  );
}

export async function writeMembershipStatusAuditDirect(
  db: D1Database,
  ctx: { actorId: number; auditEnv?: AuditHashEnv },
  transition: Extract<TransitionResult, { ok: true }>
): Promise<void> {
  await writeAudit(
    db,
    {
      actorId: ctx.actorId,
      action: AuditAction.MEMBERSHIP_STATUS_CHANGED,
      entityType: "membership",
      entityId: transition.membershipId,
      before: transition.before,
      after: transition.after,
      ip: null,
    },
    ctx.auditEnv ?? {}
  );
}

export type RenewInput = {
  membershipId: number;
  actorId: number;
  reason?: string;
};

/** Admin: extend current period (mark renewed / mark paid for M5). */
export async function markMembershipRenewed(
  db: D1Database,
  input: RenewInput,
  clock: ClockFn = defaultClock
): Promise<TransitionResult> {
  const current = await getMembershipRecordById(db, input.membershipId);
  if (!current) return { ok: false, error: "Membership not found." };
  if (current.status !== "active" && current.status !== "lapsed") {
    return { ok: false, error: "Only active or lapsed memberships can be renewed." };
  }
  return transitionStatus(
    db,
    {
      membershipId: input.membershipId,
      toStatus: "active",
      reason: input.reason ?? "membership.admin_renewed",
      actorId: input.actorId,
      setPeriodOnActivate: true,
    },
    clock
  );
}

/** Alias for paid renewals until M12 Stripe. */
export const markMembershipPaid = markMembershipRenewed;

export type LapseCronResult = {
  examined: number;
  lapsed: number;
  skipped: number;
};

/** Daily job: active → lapsed after expiry + grace. Idempotent. */
export async function runMembershipLapseCron(
  db: D1Database,
  clock: ClockFn = defaultClock
): Promise<LapseCronResult> {
  const now = clock();
  const rows = await db
    .prepare(
      `SELECT ms.id, ms.status, ms.expires_at, mt.grace_days
       FROM memberships ms
       JOIN membership_types mt ON mt.id = ms.type_id
       WHERE ms.ended_at IS NULL AND ms.status = 'active' AND ms.expires_at IS NOT NULL`
    )
    .all<{ id: number; status: string; expires_at: string; grace_days: number }>();

  let lapsed = 0;
  let skipped = 0;
  for (const row of rows.results ?? []) {
    if (!isPastGrace(String(row.expires_at), Number(row.grace_days ?? 0), now)) {
      skipped += 1;
      continue;
    }
    const res = await transitionStatus(
      db,
      {
        membershipId: Number(row.id),
        toStatus: "lapsed",
        reason: "membership.cron_lapsed",
        actorId: null,
      },
      clock
    );
    if (res.ok && res.fromStatus === "active" && res.toStatus === "lapsed") {
      lapsed += 1;
    } else {
      skipped += 1;
    }
  }
  return { examined: rows.results?.length ?? 0, lapsed, skipped };
}

export async function listMembershipHistory(
  db: D1Database,
  membershipId: number
): Promise<{ from_status: string | null; to_status: string; reason: string; at: string }[]> {
  const res = await db
    .prepare(
      `SELECT from_status, to_status, reason, at FROM membership_history
       WHERE membership_id = ? ORDER BY id`
    )
    .bind(membershipId)
    .all<{ from_status: string | null; to_status: string; reason: string; at: string }>();
  return res.results ?? [];
}