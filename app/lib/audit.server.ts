/**
 * Append-only audit log writer. No update or delete APIs for audit_log.
 */

export const AuditAction = {
  MEMBER_ROLE_CHANGED: "member.role_changed",
  MEMBER_UNSUSPENDED: "member.unsuspended",
  MEMBER_SUSPENDED: "member.suspended",
  MEMBER_DELETED: "member.deleted",
  MEMBER_PROFILE_UPDATED: "member.profile_updated",
  MEMBERSHIP_TYPE_CREATED: "membership_type.created",
  MEMBERSHIP_TYPE_UPDATED: "membership_type.updated",
  MEMBERSHIP_TYPE_RENAMED: "membership_type.renamed",
  MEMBERSHIP_TYPE_ARCHIVED: "membership_type.archived",
  MEMBERSHIP_TYPE_FIELDS_UPDATED: "membership_type.fields_updated",
  MEMBERSHIP_STATUS_CHANGED: "membership.status_changed",
  MEMBERSHIP_TYPE_REASSIGNED: "membership.type_reassigned",
  SETTING_UPSERTED: "setting.upserted",
  PAGE_CREATED: "page.created",
  PAGE_UPDATED: "page.updated",
  CAMPAIGN_CREATED: "campaign.created",
  CAMPAIGN_UPDATED: "campaign.updated",
  CAMPAIGN_TEST_SENT: "campaign.test_sent",
  CAMPAIGN_SEND_CONFIRMED: "campaign.send_confirmed",
  CAMPAIGN_SENT: "campaign.sent",
  CAMPAIGN_DISABLED: "campaign.disabled",
  GROUP_CREATED: "group.created",
  GROUP_UPDATED: "group.updated",
  GROUP_ARCHIVED: "group.archived",
  GROUP_MEMBER_JOINED: "group.member_joined",
  GROUP_MEMBER_LEFT: "group.member_left",
  GROUP_MEMBER_REQUESTED: "group.member_requested",
  GROUP_MEMBER_APPROVED: "group.member_approved",
  GROUP_MEMBER_REJECTED: "group.member_rejected",
  GROUP_MEMBER_INVITED: "group.member_invited",
  GROUP_MEMBER_INVITE_ACCEPTED: "group.member_invite_accepted",
  GROUP_MEMBER_ROLE_CHANGED: "group.member_role_changed",
  GROUP_MEMBER_REMOVED: "group.member_removed",
  EVENT_CREATED: "event.created",
  EVENT_UPDATED: "event.updated",
  EVENT_PUBLISHED: "event.published",
  EVENT_CANCELLED: "event.cancelled",
  EVENT_ARCHIVED: "event.archived",
  EVENT_RSVP_CREATED: "event.rsvp_created",
  EVENT_RSVP_CANCELLED: "event.rsvp_cancelled",
  EVENT_RSVP_ADMIN_CHANGED: "event.rsvp_admin_changed",
  EVENT_CHECKED_IN: "event.checked_in",
  EVENT_NO_SHOW_MARKED: "event.no_show_marked",
  EVENT_ATTENDEES_EXPORTED: "event.attendees_exported",
  MEMBER_CALENDAR_TOKEN_REGENERATED: "member.calendar_token_regenerated",
  GROUP_MEMBER_BULK_ADDED: "group.member_bulk_added",
  FORUM_POST_REPORTED: "forum.post_reported",
  FORUM_MODERATION_ACTION: "forum.moderation_action",
  ANNOUNCEMENT_CREATED: "announcement.created",
  ANNOUNCEMENT_UPDATED: "announcement.updated",
  ANNOUNCEMENT_DELETED: "announcement.deleted",
  SEGMENT_CREATED: "segment.created",
  SEGMENT_UPDATED: "segment.updated",
  SEGMENT_DELETED: "segment.deleted",
  MEMBER_BULK_ACTION: "member.bulk_action",
  MEMBER_CSV_IMPORTED: "member.csv_imported",
  MEMBER_CSV_EXPORTED: "member.csv_exported",
  AUDIT_LOG_EXPORTED: "audit_log.exported",
  GDPR_DATA_EXPORTED: "gdpr.data_exported",
  GDPR_DELETE_REQUESTED: "gdpr.delete_requested",
  GDPR_DELETE_PROCESSED: "gdpr.delete_processed",
  GDPR_RETENTION_PURGE: "gdpr.retention_purge",
  NAVIGATION_UPDATED: "navigation.updated",
  PAYMENT_REFUNDED: "payment.refunded",
} as const;

export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export type WriteAuditInput = {
  actorId: number | null;
  action: AuditAction;
  entityType: string;
  entityId: number | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
};

export type AuditHashEnv = {
  AUDIT_IP_HASH_SECRET?: string;
};

export function readAuditEnv(env: unknown): AuditHashEnv {
  if (env && typeof env === "object") {
    const secret = (env as AuditHashEnv).AUDIT_IP_HASH_SECRET;
    if (typeof secret === "string" && secret.trim()) {
      return { AUDIT_IP_HASH_SECRET: secret };
    }
  }
  return {};
}

export function clientIpFromRequest(request: Request): string | null {
  const raw =
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    null;
  if (!raw || raw === "unknown") return null;
  return raw;
}

/** Salted SHA-256 of IP; null when IP or secret is missing. Never store raw IP. */
export async function hashAuditIp(
  ip: string | null | undefined,
  secret: string | null | undefined
): Promise<string | null> {
  if (!ip?.trim() || !secret?.trim()) return null;
  const payload = new TextEncoder().encode(`audit-ip-v1\0${secret}\0${ip.trim()}`);
  const digest = await crypto.subtle.digest("SHA-256", payload);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function stableJson(value: unknown): string | null {
  if (value === undefined) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return JSON.stringify({ error: "unserializable" });
  }
}

/** Redact known sensitive keys from audit snapshots. */
export function sanitizeAuditSnapshot(value: unknown): unknown {
  if (value == null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(sanitizeAuditSnapshot);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k === "password" || k === "password_hash" || k === "passwordHash") continue;
    out[k] = sanitizeAuditSnapshot(v);
  }
  return out;
}

export async function writeAuditFromRequest(
  db: D1Database,
  request: Request,
  input: Omit<WriteAuditInput, "ip">,
  env: AuditHashEnv = {}
): Promise<void> {
  await writeAudit(
    db,
    { ...input, ip: clientIpFromRequest(request) },
    env
  );
}

export async function writeAudit(
  db: D1Database,
  input: WriteAuditInput,
  env: AuditHashEnv = {}
): Promise<void> {
  const beforeJson = stableJson(
    input.before !== undefined ? sanitizeAuditSnapshot(input.before) : null
  );
  const afterJson = stableJson(input.after !== undefined ? sanitizeAuditSnapshot(input.after) : null);
  const ipHash = await hashAuditIp(input.ip, env.AUDIT_IP_HASH_SECRET);
  const at = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO audit_log (at, actor_id, action, entity_type, entity_id, before_json, after_json, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      at,
      input.actorId,
      input.action,
      input.entityType,
      input.entityId,
      beforeJson,
      afterJson,
      ipHash
    )
    .run();
}