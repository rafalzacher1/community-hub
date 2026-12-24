/**
 * Data layer for Cloudflare D1 (M4 schema).
 */

import type { RegistrationFieldDef } from "./membership-registration-fields";

export type User = {
  id: number;
  email: string;
  password: string;
  membership: string | null;
  siteRole: "member" | "site_admin";
  firstName: string | null;
  lastName: string | null;
  about: string | null;
  photo: string | null;
  studentEmail: string | null;
  country: string | null;
  city: string | null;
  dob: string | null;
  spaceWord: string | null;
  website: string | null;
  facebook: string | null;
  twitterX: string | null;
  instagram: string | null;
  linkedin: string | null;
  comments: string | null;
  profileExtra: Record<string, string>;
  status: string | null;
  createdAt: string | null;
};

export type Page = {
  id: number;
  slug: string;
  title: string;
  content: string | null;
  status: string | null;
  visibility: string | null;
  publishedAt: string | null;
  createdAt: string | null;
};

export type Subscriber = {
  id: number;
  email: string;
  createdAt: string | null;
};

/** Campaign row mapped for legacy mail UI. */
export type MailRow = {
  id: number;
  slug: string;
  title: string;
  status: string;
  subject: string;
  bodyType: string;
  bodyPlain: string;
  bodyHtml: string;
  recipientTypes: string;
  scheduleMode: string;
  scheduledAt: string | null;
  scheduleInterval: string;
  recurringTime: string;
  createdAt: string | null;
};

type D1Result = { meta: { last_row_id: number | undefined; changes: number } };

const MEMBER_SELECT = `
  m.id, m.email, m.password_hash AS password, m.first_name AS firstName, m.last_name AS lastName,
  m.bio AS about, m.photo_key AS photo, m.site_role AS siteRole, m.account_status AS status, m.created_at AS createdAt,
  mt.name AS membership
`;

const ACTIVE_MEMBERSHIP_JOIN = `
  FROM members m
  LEFT JOIN memberships ms ON ms.member_id = m.id AND ms.ended_at IS NULL
    AND ms.status IN ('active', 'pending')
  LEFT JOIN membership_types mt ON mt.id = ms.type_id AND mt.archived_at IS NULL
`;

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || `type-${Date.now()}`;
}

function rowToUser(r: Record<string, unknown>): User {
  const siteRole = String(r.siteRole ?? "member") === "site_admin" ? "site_admin" : "member";
  return {
    id: Number(r.id),
    email: String(r.email),
    password: String(r.password),
    membership: r.membership != null ? String(r.membership) : null,
    siteRole,
    firstName: r.firstName != null ? String(r.firstName) : null,
    lastName: r.lastName != null ? String(r.lastName) : null,
    about: r.about != null ? String(r.about) : null,
    photo: r.photo != null ? String(r.photo) : null,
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
    status: r.status != null ? String(r.status) : "active",
    createdAt: r.createdAt != null ? String(r.createdAt) : null,
  };
}

async function loadProfileExtra(
  db: D1Database,
  memberId: number
): Promise<Record<string, string>> {
  const res = await db
    .prepare(
      `SELECT d.key, v.value FROM custom_field_values v
       JOIN custom_field_defs d ON d.id = v.field_id
       WHERE v.entity_type = 'member' AND v.entity_id = ?`
    )
    .bind(memberId)
    .all<{ key: string; value: string | null }>();
  const out: Record<string, string> = {};
  for (const row of res.results ?? []) {
    if (row.value != null) out[row.key] = String(row.value);
  }
  return out;
}

async function enrichUser(db: D1Database, user: User): Promise<User> {
  const profileExtra = await loadProfileExtra(db, user.id);
  return { ...user, profileExtra };
}

export function getUserByEmail(db: D1Database, email: string): Promise<User | null> {
  return db
    .prepare(`SELECT ${MEMBER_SELECT} ${ACTIVE_MEMBERSHIP_JOIN} WHERE m.email = ? AND m.deleted_at IS NULL`)
    .bind(email)
    .first<Record<string, unknown>>()
    .then(async (r) => {
      if (!r) return null;
      const user = rowToUser(r);
      return enrichUser(db, user);
    });
}

export function getUserById(db: D1Database, id: number): Promise<User | null> {
  return db
    .prepare(`SELECT ${MEMBER_SELECT} ${ACTIVE_MEMBERSHIP_JOIN} WHERE m.id = ? AND m.deleted_at IS NULL`)
    .bind(id)
    .first<Record<string, unknown>>()
    .then(async (r) => {
      if (!r) return null;
      const user = rowToUser(r);
      return enrichUser(db, user);
    });
}

export function getUsers(db: D1Database): Promise<User[]> {
  return db
    .prepare(`SELECT ${MEMBER_SELECT} ${ACTIVE_MEMBERSHIP_JOIN} WHERE m.deleted_at IS NULL ORDER BY m.id`)
    .all<Record<string, unknown>>()
    .then(async (res) => {
      const users = (res.results ?? []).map((r) => rowToUser(r));
      return Promise.all(users.map((u) => enrichUser(db, u)));
    });
}

const REGISTRATION_MEMBERSHIP_LABELS: Record<string, string> = {
  member: "Member",
  contributor: "Contributor",
  branch: "Branch",
  alumni: "Alumni & Friends",
};

async function findMembershipTypeId(db: D1Database, label: string): Promise<number | null> {
  const bySlug = await db
    .prepare("SELECT id FROM membership_types WHERE lower(slug) = lower(?) AND archived_at IS NULL")
    .bind(label)
    .first<{ id: number }>();
  if (bySlug) return Number(bySlug.id);
  const byName = await db
    .prepare("SELECT id FROM membership_types WHERE lower(name) = lower(?) AND archived_at IS NULL")
    .bind(label)
    .first<{ id: number }>();
  return byName ? Number(byName.id) : null;
}

export async function resolveMembershipId(db: D1Database, raw: string | null | undefined): Promise<number | null> {
  if (raw == null || String(raw).trim() === "") return null;
  const trimmed = String(raw).trim();
  const displayName = REGISTRATION_MEMBERSHIP_LABELS[trimmed.toLowerCase()] ?? trimmed;
  const existing = await findMembershipTypeId(db, trimmed.toLowerCase());
  if (existing) return existing;
  const byName = await findMembershipTypeId(db, displayName);
  if (byName) return byName;
  const slug = slugifyName(displayName);
  const ins = await db
    .prepare(
      `INSERT INTO membership_types (name, slug, description, is_public, sort_order)
       VALUES (?, ?, NULL, 1, 0)`
    )
    .bind(displayName, slug)
    .run();
  const newId = ins.meta.last_row_id;
  return newId != null ? Number(newId) : null;
}

export type CreateUserRow = {
  membershipId?: number | null;
  firstName?: string | null;
  lastName?: string | null;
  password?: string | null;
  about?: string | null;
  photo?: string | null;
  email?: string | null;
  profileExtraJson?: string | null;
  /** Legacy M3 keys — stored in custom_field_values when defs exist. */
  studentEmail?: string | null;
  country?: string | null;
  city?: string | null;
  dob?: string | null;
  spaceWord?: string | null;
  website?: string | null;
  facebook?: string | null;
  twitterX?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
  comments?: string | null;
};

export async function getMemberIdByEmail(
  db: D1Database,
  email: string,
): Promise<number | null> {
  const row = await db
    .prepare(`SELECT id FROM members WHERE email = ? AND deleted_at IS NULL`)
    .bind(email)
    .first<{ id: number }>();
  return row ? Number(row.id) : null;
}

export async function updateMemberPasswordHash(
  db: D1Database,
  memberId: number,
  passwordHash: string,
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(`UPDATE members SET password_hash = ?, updated_at = ? WHERE id = ?`)
    .bind(passwordHash, now, memberId)
    .run();
}

/** Signup (M5): member row without membership until email is verified. */
export async function createUnverifiedMember(
  db: D1Database,
  row: CreateUserRow,
): Promise<{ memberId: number }> {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO members (email, password_hash, first_name, last_name, bio, photo_key, site_role, account_status, email_verified_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'member', 'active', NULL, ?, ?)`
  );
  const ins = await stmt
    .bind(
      row.email ?? "",
      row.password ?? "",
      row.firstName ?? null,
      row.lastName ?? null,
      row.about ?? null,
      row.photo ?? null,
      now,
      now,
    )
    .run();
  const memberId = ins.meta.last_row_id != null ? Number(ins.meta.last_row_id) : 0;
  if (memberId > 0 && row.profileExtraJson) {
    let extra: Record<string, string> = {};
    try {
      extra = JSON.parse(row.profileExtraJson) as Record<string, string>;
    } catch {
      extra = {};
    }
    if (Object.keys(extra).length > 0) {
      await upsertMemberCustomValues(db, memberId, row.membershipId ?? null, extra);
    }
  }
  return { memberId };
}

export async function createUser(db: D1Database, row: CreateUserRow): Promise<{ lastInsertRowid: string }> {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO members (email, password_hash, first_name, last_name, bio, photo_key, site_role, account_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'member', 'active', ?, ?)`
  );
  const ins = await stmt
    .bind(
      row.email ?? "",
      row.password ?? "",
      row.firstName ?? null,
      row.lastName ?? null,
      row.about ?? null,
      row.photo ?? null,
      now,
      now
    )
    .run();
  const memberId = ins.meta.last_row_id != null ? Number(ins.meta.last_row_id) : 0;
  if (row.membershipId != null && memberId > 0) {
    await db
      .prepare(
        `INSERT INTO memberships (member_id, type_id, status, joined_at, current_period_start, created_at, updated_at)
         VALUES (?, ?, 'active', ?, ?, ?, ?)`
      )
      .bind(memberId, row.membershipId, now, now, now, now)
      .run();
  }
  if (memberId > 0) {
    const legacyExtras: Record<string, string> = {};
    for (const [key, val] of [
      ["studentEmail", row.studentEmail],
      ["country", row.country],
      ["city", row.city],
      ["dob", row.dob],
      ["website", row.website],
      ["facebook", row.facebook],
      ["twitterX", row.twitterX],
      ["instagram", row.instagram],
      ["linkedin", row.linkedin],
      ["comments", row.comments],
    ] as const) {
      if (val != null && String(val).trim() !== "") legacyExtras[key] = String(val);
    }
    let extra: Record<string, string> = { ...legacyExtras };
    if (row.profileExtraJson) {
      try {
        extra = { ...extra, ...(JSON.parse(row.profileExtraJson) as Record<string, string>) };
      } catch {
        /* ignore invalid json */
      }
    }
    if (Object.keys(extra).length > 0) {
      await upsertMemberCustomValues(db, memberId, row.membershipId ?? null, extra);
    }
  }
  return { lastInsertRowid: String(memberId) };
}

async function upsertMemberCustomValues(
  db: D1Database,
  memberId: number,
  typeId: number | null,
  values: Record<string, string>
) {
  for (const [key, value] of Object.entries(values)) {
    if (!key) continue;
    const def = await db
      .prepare(
        `SELECT id FROM custom_field_defs
         WHERE scope = 'registration' AND key = ? AND (membership_type_id IS ? OR membership_type_id = ?)
         AND archived_at IS NULL
         ORDER BY membership_type_id IS NULL
         LIMIT 1`
      )
      .bind(key, typeId, typeId)
      .first<{ id: number }>();
    const fieldId = def?.id;
    if (!fieldId) continue;
    await db
      .prepare(
        `INSERT INTO custom_field_values (field_id, entity_type, entity_id, value)
         VALUES (?, 'member', ?, ?)
         ON CONFLICT(field_id, entity_type, entity_id) DO UPDATE SET value = excluded.value`
      )
      .bind(fieldId, memberId, value)
      .run();
  }
}

export type UpdateUserRow = {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  about?: string | null;
  profileExtra?: string | null;
  studentEmail?: string | null;
  country?: string | null;
  city?: string | null;
  dob?: string | null;
  website?: string | null;
  facebook?: string | null;
  twitterX?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
};

export async function getMemberAuditSnapshot(db: D1Database, id: number): Promise<Record<string, unknown> | null> {
  const row = await db
    .prepare(
      `SELECT id, email, first_name, last_name, site_role, account_status, deleted_at, directory_visibility
       FROM members WHERE id = ?`
    )
    .bind(id)
    .first<Record<string, unknown>>();
  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    firstName: row.first_name != null ? String(row.first_name) : null,
    lastName: row.last_name != null ? String(row.last_name) : null,
    siteRole: String(row.site_role),
    accountStatus: String(row.account_status),
    deletedAt: row.deleted_at,
    directoryVisibility: row.directory_visibility != null ? String(row.directory_visibility) : null,
  };
}

export function setUserStatus(db: D1Database, id: number, status: "active" | "suspended"): Promise<void> {
  return db
    .prepare("UPDATE members SET account_status = ?, updated_at = ? WHERE id = ?")
    .bind(status, new Date().toISOString(), id)
    .run()
    .then(() => {});
}

export type SiteAdminRow = {
  id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
};

export async function countSiteAdmins(db: D1Database): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM members WHERE site_role = 'site_admin' AND deleted_at IS NULL AND account_status != 'deleted'`,
    )
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

export async function listSiteAdmins(db: D1Database): Promise<SiteAdminRow[]> {
  const res = await db
    .prepare(
      `SELECT id, email, first_name, last_name FROM members
       WHERE site_role = 'site_admin' AND deleted_at IS NULL AND account_status != 'deleted'
       ORDER BY email`,
    )
    .all<{ id: number; email: string; first_name: string | null; last_name: string | null }>();
  return (res.results ?? []).map((r) => ({
    id: Number(r.id),
    email: String(r.email),
    firstName: r.first_name != null ? String(r.first_name) : null,
    lastName: r.last_name != null ? String(r.last_name) : null,
  }));
}

export async function searchMembersForPromotion(
  db: D1Database,
  query: string,
): Promise<SiteAdminRow[]> {
  const like = `%${query.replace(/%/g, "\\%")}%`;
  const res = await db
    .prepare(
      `SELECT id, email, first_name, last_name FROM members
       WHERE deleted_at IS NULL AND account_status != 'deleted' AND site_role != 'site_admin'
       AND (email LIKE ? ESCAPE '\\' OR first_name LIKE ? ESCAPE '\\' OR last_name LIKE ? ESCAPE '\\')
       ORDER BY email LIMIT 20`,
    )
    .bind(like, like, like)
    .all<{ id: number; email: string; first_name: string | null; last_name: string | null }>();
  return (res.results ?? []).map((r) => ({
    id: Number(r.id),
    email: String(r.email),
    firstName: r.first_name != null ? String(r.first_name) : null,
    lastName: r.last_name != null ? String(r.last_name) : null,
  }));
}

export type SetSiteRoleResult = "ok" | "not_found" | "last_admin";

export async function setMemberSiteRole(
  db: D1Database,
  id: number,
  siteRole: "member" | "site_admin",
): Promise<SetSiteRoleResult> {
  const row = await db
    .prepare(`SELECT site_role FROM members WHERE id = ? AND deleted_at IS NULL`)
    .bind(id)
    .first<{ site_role: string }>();
  if (!row) return "not_found";
  if (row.site_role === "site_admin" && siteRole === "member") {
    const n = await countSiteAdmins(db);
    if (n <= 1) return "last_admin";
  }
  const r = await db
    .prepare(
      `UPDATE members SET site_role = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
    )
    .bind(siteRole, new Date().toISOString(), id)
    .run();
  return (r.meta.changes ?? 0) > 0 ? "ok" : "not_found";
}

export async function softDeleteMember(db: D1Database, id: number): Promise<boolean> {
  const now = new Date().toISOString();
  const r = await db
    .prepare(
      `UPDATE members SET deleted_at = ?, account_status = 'deleted', updated_at = ? WHERE id = ? AND deleted_at IS NULL`
    )
    .bind(now, now, id)
    .run();
  return (r.meta.changes ?? 0) > 0;
}

export async function getMembershipTypeSnapshot(
  db: D1Database,
  name: string
): Promise<Record<string, unknown> | null> {
  const row = await db
    .prepare(
      `SELECT id, name, slug, description, archived_at FROM membership_types WHERE lower(name) = lower(?)`
    )
    .bind(name)
    .first<Record<string, unknown>>();
  if (!row) return null;
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: row.description != null ? String(row.description) : null,
    archivedAt: row.archived_at,
  };
}

export async function getPageAuditSnapshot(db: D1Database, slug: string): Promise<Record<string, unknown> | null> {
  const row = await db.prepare("SELECT id, slug, title, status, visibility FROM pages WHERE slug = ?").bind(slug).first();
  if (!row) return null;
  const r = row as Record<string, unknown>;
  return {
    id: Number(r.id),
    slug: String(r.slug),
    title: String(r.title),
    status: String(r.status),
    visibility: String(r.visibility),
  };
}

export async function getCampaignAuditSnapshot(db: D1Database, id: number): Promise<Record<string, unknown> | null> {
  const row = await db
    .prepare("SELECT id, subject, status, scheduled_at FROM campaigns WHERE id = ?")
    .bind(id)
    .first();
  if (!row) return null;
  const r = row as Record<string, unknown>;
  return { id: Number(r.id), subject: String(r.subject), status: String(r.status), scheduledAt: r.scheduled_at };
}

export async function getSettingAuditSnapshot(db: D1Database, key: string): Promise<Record<string, unknown> | null> {
  const row = await db.prepare("SELECT key, value FROM settings WHERE key = ?").bind(key).first();
  if (!row) return null;
  const r = row as Record<string, unknown>;
  return { key: String(r.key), value: String(r.value) };
}

export function touchMemberLogin(db: D1Database, id: number): Promise<void> {
  return db
    .prepare("UPDATE members SET last_login_at = ?, updated_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), new Date().toISOString(), id)
    .run()
    .then(() => {});
}

export function getDistinctMemberships(db: D1Database): Promise<{ name: string; count: number }[]> {
  return db
    .prepare(
      `SELECT mt.name AS name, COUNT(DISTINCT ms.member_id) AS count
       FROM membership_types mt
       LEFT JOIN memberships ms ON ms.type_id = mt.id AND ms.ended_at IS NULL
       WHERE mt.archived_at IS NULL
       GROUP BY mt.id
       ORDER BY mt.sort_order, mt.name`
    )
    .all<{ name: string; count: number }>()
    .then((res) =>
      (res.results ?? []).map((r) => ({ name: String(r.name), count: Number(r.count) }))
    );
}

export type MembershipWithRegistrationFields = {
  id?: number;
  name: string;
  slug?: string;
  description?: string | null;
  periodMonths?: number | null;
  renewalMode?: "rolling" | "fixed_date";
  fixedRenewalMonthDay?: string | null;
  graceDays?: number;
  requiresApproval?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
  priceMinor?: number | null;
  currency?: string;
  archivedAt?: string | null;
  count: number;
  registrationFields: RegistrationFieldDef[];
};

function defsFromRows(rows: { key: string; label: string; type: string; required: number }[]): RegistrationFieldDef[] {
  return rows.map((r) => ({
    key: r.key,
    label: r.label,
    type: (["text", "email", "textarea", "date", "url"].includes(r.type) ? r.type : "text") as RegistrationFieldDef["type"],
    required: Boolean(r.required),
  }));
}

export async function getMembershipsWithRegistrationFields(
  db: D1Database
): Promise<MembershipWithRegistrationFields[]> {
  const types = await db
    .prepare(
      `SELECT mt.id, mt.name, mt.slug, mt.description, mt.period_months, mt.renewal_mode,
              mt.fixed_renewal_month_day, mt.grace_days, mt.requires_approval, mt.is_public,
              mt.sort_order, mt.price_minor, mt.currency, mt.archived_at,
              COUNT(DISTINCT ms.member_id) AS count
       FROM membership_types mt
       LEFT JOIN memberships ms ON ms.type_id = mt.id AND ms.ended_at IS NULL
       WHERE mt.archived_at IS NULL
       GROUP BY mt.id
       ORDER BY mt.sort_order, mt.name`
    )
    .all<Record<string, unknown>>();
  const out: MembershipWithRegistrationFields[] = [];
  for (const t of types.results ?? []) {
    const defs = await db
      .prepare(
        `SELECT key, label, type, required FROM custom_field_defs
         WHERE scope = 'registration' AND membership_type_id = ? AND archived_at IS NULL
         ORDER BY sort_order, id`
      )
      .bind(t.id)
      .all<{ key: string; label: string; type: string; required: number }>();
    out.push({
      id: Number(t.id),
      name: String(t.name),
      slug: String(t.slug),
      description: t.description != null ? String(t.description) : null,
      periodMonths: t.period_months != null ? Number(t.period_months) : null,
      renewalMode: String(t.renewal_mode) === "fixed_date" ? "fixed_date" : "rolling",
      fixedRenewalMonthDay:
        t.fixed_renewal_month_day != null ? String(t.fixed_renewal_month_day) : null,
      graceDays: Number(t.grace_days ?? 0),
      requiresApproval: Boolean(t.requires_approval),
      isPublic: Boolean(t.is_public),
      sortOrder: Number(t.sort_order ?? 0),
      priceMinor: t.price_minor != null ? Number(t.price_minor) : null,
      currency: String(t.currency ?? "GBP"),
      archivedAt: t.archived_at != null ? String(t.archived_at) : null,
      count: Number(t.count),
      registrationFields: defsFromRows(defs.results ?? []),
    });
  }
  return out;
}

export type UpsertMembershipTypeInput = {
  name: string;
  slug?: string;
  description?: string | null;
  periodMonths?: number | null;
  renewalMode?: "rolling" | "fixed_date";
  fixedRenewalMonthDay?: string | null;
  graceDays?: number;
  requiresApproval?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
  permissions?: string | null;
  registrationFieldsJson?: string | null;
};

export async function updateMembershipTypeById(
  db: D1Database,
  id: number,
  input: UpsertMembershipTypeInput
): Promise<boolean> {
  const slug = input.slug?.trim() ? input.slug.trim() : slugifyName(input.name);
  const now = new Date().toISOString();
  const r = await db
    .prepare(
      `UPDATE membership_types SET name = ?, slug = ?, description = ?, period_months = ?,
       renewal_mode = ?, fixed_renewal_month_day = ?, grace_days = ?, requires_approval = ?,
       is_public = ?, sort_order = ?, updated_at = ?
       WHERE id = ? AND archived_at IS NULL`
    )
    .bind(
      input.name,
      slug,
      input.description ?? null,
      input.periodMonths ?? null,
      input.renewalMode ?? "rolling",
      input.fixedRenewalMonthDay ?? null,
      input.graceDays ?? 0,
      input.requiresApproval ? 1 : 0,
      input.isPublic === false ? 0 : 1,
      input.sortOrder ?? 0,
      now,
      id
    )
    .run();
  if ((r.meta.changes ?? 0) === 0) return false;
  if (input.registrationFieldsJson) {
    try {
      const fields = JSON.parse(input.registrationFieldsJson) as RegistrationFieldDef[];
      await replaceRegistrationFieldsForType(db, id, fields);
    } catch {
      /* ignore */
    }
  }
  if (input.permissions) {
    await db
      .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`)
      .bind(`membership_type:${id}:permissions`, input.permissions)
      .run();
  }
  return true;
}

export function getRegistrationFieldsByMembershipId(
  db: D1Database,
  membershipId: number | null
): Promise<RegistrationFieldDef[]> {
  if (membershipId == null) return Promise.resolve([]);
  return db
    .prepare(
      `SELECT key, label, type, required FROM custom_field_defs
       WHERE scope = 'registration' AND membership_type_id = ? AND archived_at IS NULL
       ORDER BY sort_order, id`
    )
    .bind(membershipId)
    .all<{ key: string; label: string; type: string; required: number }>()
    .then((res) => defsFromRows(res.results ?? []));
}

export async function replaceRegistrationFieldsForType(
  db: D1Database,
  membershipTypeId: number,
  fields: RegistrationFieldDef[]
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE custom_field_defs SET archived_at = ?, updated_at = ?
       WHERE scope = 'registration' AND membership_type_id = ? AND archived_at IS NULL`
    )
    .bind(now, now, membershipTypeId)
    .run();
  let order = 0;
  for (const f of fields) {
    await db
      .prepare(
        `INSERT INTO custom_field_defs (scope, key, label, type, required, visibility, membership_type_id, sort_order, created_at, updated_at)
         VALUES ('registration', ?, ?, ?, ?, 'public', ?, ?, ?, ?)`
      )
      .bind(f.key, f.label, f.type, f.required ? 1 : 0, membershipTypeId, order++, now, now)
      .run();
  }
}

export async function updateMembershipRegistrationFields(
  db: D1Database,
  membershipName: string,
  json: string
): Promise<number> {
  const row = await db
    .prepare("SELECT id FROM membership_types WHERE lower(name) = lower(?) AND archived_at IS NULL")
    .bind(membershipName)
    .first<{ id: number }>();
  if (!row) return 0;
  const parsed = JSON.parse(json) as RegistrationFieldDef[];
  await replaceRegistrationFieldsForType(db, Number(row.id), parsed);
  return 1;
}

export function insertMembership(
  db: D1Database,
  row: UpsertMembershipTypeInput
): Promise<{ lastInsertRowid: string }> {
  const slug = row.slug?.trim() ? row.slug.trim() : slugifyName(row.name);
  const now = new Date().toISOString();
  return (async () => {
    const stmt = db.prepare(
      `INSERT INTO membership_types (
         name, slug, description, period_months, renewal_mode, fixed_renewal_month_day,
         grace_days, requires_approval, is_public, sort_order, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const ins = await stmt
      .bind(
        row.name,
        slug,
        row.description ?? null,
        row.periodMonths ?? null,
        row.renewalMode ?? "rolling",
        row.fixedRenewalMonthDay ?? null,
        row.graceDays ?? 0,
        row.requiresApproval ? 1 : 0,
        row.isPublic === false ? 0 : 1,
        row.sortOrder ?? 0,
        now,
        now
      )
      .run();
    const typeId = ins.meta.last_row_id != null ? Number(ins.meta.last_row_id) : 0;
    if (row.registrationFieldsJson && typeId > 0) {
      try {
        const fields = JSON.parse(row.registrationFieldsJson) as RegistrationFieldDef[];
        await replaceRegistrationFieldsForType(db, typeId, fields);
      } catch {
        /* empty */
      }
    }
    if (row.permissions && typeId > 0) {
      await db
        .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`)
        .bind(`membership_type:${typeId}:permissions`, row.permissions)
        .run();
    }
    return { lastInsertRowid: String(typeId) };
  })();
}

export function renameMembership(db: D1Database, oldName: string, newName: string): Promise<number> {
  const slug = slugifyName(newName);
  return db
    .prepare(
      `UPDATE membership_types SET name = ?, slug = ?, updated_at = ? WHERE lower(name) = lower(?) AND archived_at IS NULL`
    )
    .bind(newName, slug, new Date().toISOString(), oldName)
    .run()
    .then((r: D1Result) => r.meta.changes ?? 0);
}

export function reassignMembershipAndDelete(
  db: D1Database,
  fromName: string,
  toName: string | null
): Promise<{ usersUpdated: number; deleted: boolean }> {
  return (async () => {
    const from = await db
      .prepare("SELECT id FROM membership_types WHERE lower(name) = lower(?) AND archived_at IS NULL")
      .bind(fromName)
      .first<{ id: number }>();
    if (!from) return { usersUpdated: 0, deleted: false };
    const fromId = Number(from.id);
    let toId: number | null = null;
    if (toName != null && String(toName).trim() !== "") {
      const to = await db
        .prepare("SELECT id FROM membership_types WHERE lower(name) = lower(?) AND archived_at IS NULL")
        .bind(String(toName).trim())
        .first<{ id: number }>();
      if (!to) return { usersUpdated: 0, deleted: false };
      toId = Number(to.id);
    }
    const upd = await db
      .prepare(
        `UPDATE memberships SET type_id = ?, updated_at = ? WHERE type_id = ? AND ended_at IS NULL`
      )
      .bind(toId, new Date().toISOString(), fromId)
      .run();
    const usersUpdated = upd.meta.changes ?? 0;
    const now = new Date().toISOString();
    await db
      .prepare("UPDATE membership_types SET archived_at = ?, updated_at = ? WHERE id = ?")
      .bind(now, now, fromId)
      .run();
    return { usersUpdated, deleted: true };
  })();
}

export function updateUser(db: D1Database, id: number, row: UpdateUserRow): Promise<void> {
  const now = new Date().toISOString();
  return db
    .prepare(
      `UPDATE members SET first_name = ?, last_name = ?, email = ?, bio = ?, updated_at = ? WHERE id = ?`
    )
    .bind(row.firstName ?? null, row.lastName ?? null, row.email ?? null, row.about ?? null, now, id)
    .run()
  .then(() => {});
}

function rowToPage(r: Record<string, unknown>): Page {
  const raw = r.status != null ? String(r.status) : null;
  const status =
    raw === "active" || raw === "published"
      ? "published"
      : raw === "draft"
        ? "draft"
        : raw;
  return {
    id: Number(r.id),
    slug: String(r.slug),
    title: String(r.title),
    content: r.content != null ? String(r.content) : null,
    status,
    visibility: r.visibility != null ? String(r.visibility) : "public",
    publishedAt: r.published_at != null ? String(r.published_at) : null,
    createdAt: r.created_at != null ? String(r.created_at) : null,
  };
}

export function getPageBySlug(db: D1Database, slug: string): Promise<Page | null> {
  return db
    .prepare("SELECT * FROM pages WHERE slug = ?")
    .bind(slug)
    .first<Record<string, unknown>>()
    .then((r) => (r ? rowToPage(r) : null));
}

export function getPages(db: D1Database): Promise<Page[]> {
  return db
    .prepare("SELECT * FROM pages ORDER BY id")
    .all<Record<string, unknown>>()
    .then((res) => (res.results ?? []).map((r) => rowToPage(r)));
}

export function createPage(
  db: D1Database,
  row: { title: string; slug: string; content?: string | null; status?: string }
): Promise<{ lastInsertRowid: string }> {
  const now = new Date().toISOString();
  const status =
    row.status === "published" || row.status === "active"
      ? "published"
      : "draft";
  const publishedAt = status === "published" ? now : null;
  const stmt = db
    .prepare(
      `INSERT INTO pages (title, slug, content, status, visibility, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'public', ?, ?, ?)`
    )
    .bind(row.title, row.slug, row.content ?? null, status, publishedAt, now, now);
  return stmt.run().then((r: D1Result) => ({ lastInsertRowid: String(r.meta.last_row_id ?? 0) }));
}

export function updatePageBySlug(
  db: D1Database,
  oldSlug: string,
  updates: {
    title: string;
    slug: string;
    content?: string | null;
    status?: "draft" | "published";
  }
): Promise<boolean> {
  const now = new Date().toISOString();
  const status = updates.status;
  if (status === "published") {
    return db
      .prepare(
        `UPDATE pages SET title = ?, slug = ?, content = COALESCE(?, content),
          status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE slug = ?`,
      )
      .bind(updates.title, updates.slug, updates.content ?? null, now, now, oldSlug)
      .run()
      .then((r: D1Result) => (r.meta.changes ?? 0) > 0);
  }
  if (status === "draft") {
    return db
      .prepare(
        `UPDATE pages SET title = ?, slug = ?, content = COALESCE(?, content),
          status = 'draft', updated_at = ? WHERE slug = ?`,
      )
      .bind(updates.title, updates.slug, updates.content ?? null, now, oldSlug)
      .run()
      .then((r: D1Result) => (r.meta.changes ?? 0) > 0);
  }
  return db
    .prepare(
      `UPDATE pages SET title = ?, slug = ?, content = COALESCE(?, content), updated_at = ? WHERE slug = ?`,
    )
    .bind(updates.title, updates.slug, updates.content ?? null, now, oldSlug)
    .run()
    .then((r: D1Result) => (r.meta.changes ?? 0) > 0);
}

export function getSubscriberByEmail(db: D1Database, email: string): Promise<Subscriber | null> {
  const row = db.prepare("SELECT * FROM subscribers WHERE email = ?").bind(email).first();
  return row.then((r: Record<string, unknown> | null) =>
    r
      ? {
          id: Number(r.id),
          email: String(r.email),
          createdAt: r.created_at != null ? String(r.created_at) : null,
        }
      : null
  );
}

export function createSubscriber(db: D1Database, email: string): Promise<void> {
  const now = new Date().toISOString();
  return db
    .prepare("INSERT INTO subscribers (email, created_at, updated_at) VALUES (?, ?, ?)")
    .bind(email, now, now)
    .run()
    .then(() => {});
}

export function getNavigation(db: D1Database): Promise<{ selectedLinks: unknown; createdAt: string } | null> {
  const row = db.prepare("SELECT * FROM navigation ORDER BY id DESC LIMIT 1").first();
  return row.then((r: Record<string, unknown> | null) => {
    if (!r) return null;
    return {
      selectedLinks: r.selected_links ? JSON.parse(String(r.selected_links)) : null,
      createdAt: String(r.created_at ?? ""),
    };
  });
}

export function insertNavigation(db: D1Database, selectedLinks: unknown): Promise<void> {
  const now = new Date().toISOString();
  return db
    .prepare("INSERT INTO navigation (selected_links, created_at, updated_at) VALUES (?, ?, ?)")
    .bind(JSON.stringify(selectedLinks), now, now)
    .run()
    .then(() => {});
}

function rowToMailRow(r: Record<string, unknown>): MailRow {
  const id = Number(r.id);
  const audience = r.audience_json != null ? String(r.audience_json) : "[]";
  let meta: { scheduleMode?: string; scheduleInterval?: string; recurringTime?: string; title?: string; slug?: string } = {};
  try {
    const parsed = JSON.parse(audience) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      meta = parsed as typeof meta;
    }
  } catch {
    /* legacy audience is array */
  }
  const subject = String(r.subject ?? "");
  let recipientTypes = "[]";
  try {
    const parsed = JSON.parse(audience || "[]") as unknown;
    if (Array.isArray(parsed)) recipientTypes = audience;
    else if (parsed && typeof parsed === "object" && Array.isArray((parsed as { recipients?: unknown }).recipients)) {
      recipientTypes = JSON.stringify((parsed as { recipients: unknown[] }).recipients);
    }
  } catch {
    recipientTypes = "[]";
  }
  return {
    id,
    slug: meta.slug ?? `campaign-${id}`,
    title: meta.title ?? (subject || "Campaign"),
    status: String(r.status ?? "draft"),
    subject,
    bodyType: r.body_html && String(r.body_html).trim() ? "html" : "plain",
    bodyPlain: String(r.body_md ?? ""),
    bodyHtml: String(r.body_html ?? ""),
    recipientTypes,
    scheduleMode: meta.scheduleMode ?? (r.scheduled_at ? "once" : "now"),
    scheduledAt: r.scheduled_at != null ? String(r.scheduled_at) : null,
    scheduleInterval: meta.scheduleInterval ?? "daily",
    recurringTime: meta.recurringTime ?? "09:00",
    createdAt: r.created_at != null ? String(r.created_at) : null,
  };
}

export function getMail(db: D1Database): Promise<MailRow[]> {
  return db
    .prepare(
      `SELECT id, subject, body_md, body_html, audience_json, status, scheduled_at, created_at FROM campaigns ORDER BY id`
    )
    .all()
    .then((res: { results?: Record<string, unknown>[] }) =>
      (res.results ?? []).map((r) => rowToMailRow(r))
    );
}

export type InsertMailRow = {
  slug: string;
  title: string;
  status?: string;
  subject: string;
  bodyType: string;
  bodyPlain: string;
  bodyHtml: string;
  recipientTypes: string;
  scheduleMode: string;
  scheduledAt: string | null;
  scheduleInterval: string;
  recurringTime: string;
};

export function insertMail(db: D1Database, row: InsertMailRow): Promise<{ lastInsertRowid: string }> {
  const now = new Date().toISOString();
  let audience: string;
  try {
    const recipients = JSON.parse(row.recipientTypes);
    if (Array.isArray(recipients)) {
      audience = JSON.stringify({
        recipients,
        slug: row.slug,
        title: row.title,
        scheduleMode: row.scheduleMode,
        scheduleInterval: row.scheduleInterval,
        recurringTime: row.recurringTime,
      });
    } else {
      audience = row.recipientTypes;
    }
  } catch {
    audience = JSON.stringify({
      recipients: [],
      slug: row.slug,
      title: row.title,
      scheduleMode: row.scheduleMode,
      scheduleInterval: row.scheduleInterval,
      recurringTime: row.recurringTime,
    });
  }
  const stmt = db.prepare(
    `INSERT INTO campaigns (subject, body_md, body_html, audience_json, status, scheduled_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  return stmt
    .bind(
      row.subject || row.title,
      row.bodyPlain,
      row.bodyHtml,
      audience,
      row.status ?? "draft",
      row.scheduledAt,
      now,
      now
    )
    .run()
    .then((r: D1Result) => ({ lastInsertRowid: String(r.meta.last_row_id ?? 0) }));
}

export function getMailById(db: D1Database, id: number): Promise<MailRow | null> {
  return db
    .prepare(
      `SELECT id, subject, body_md, body_html, audience_json, status, scheduled_at, created_at FROM campaigns WHERE id = ?`
    )
    .bind(id)
    .first()
    .then((r: Record<string, unknown> | null) => (r ? rowToMailRow(r) : null));
}

export function updateMailStatus(db: D1Database, id: number, status: string): Promise<void> {
  return db
    .prepare("UPDATE campaigns SET status = ?, updated_at = ? WHERE id = ?")
    .bind(status === "disabled" ? "disabled" : status, new Date().toISOString(), id)
    .run()
    .then(() => {});
}

export function deleteMail(db: D1Database, id: number): Promise<void> {
  return db.prepare("DELETE FROM campaigns WHERE id = ?").bind(id).run().then(() => {});
}