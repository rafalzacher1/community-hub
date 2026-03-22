/**
 * Data layer for Cloudflare D1. Used only in loaders/actions (server).
 * D1Database is provided by worker-configuration.d.ts (wrangler types).
 */

import type { RegistrationFieldDef } from "./membership-registration-fields";
import { parseProfileExtra, parseRegistrationFields } from "./membership-registration-fields";

export type User = {
  id: number;
  email: string;
  password: string;
  membership: string | null;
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
  /** Parsed from users.profile_extra JSON; custom registration keys. */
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
  createdAt: string | null;
};

export type Subscriber = {
  id: number;
  email: string;
  createdAt: string | null;
};

/** Normalized mail row (columns, not JSON blob). */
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

const USER_SELECT = `
  u.id, u.email, u.password, u.firstName, u.lastName, u.about, u.photo,
  u.studentEmail, u.country, u.city, u.dob, u.spaceWord, u.website,
  u.facebook, u.twitterX, u.instagram, u.linkedin, u.comments, u.profile_extra, u.status, u.createdAt,
  m.name AS membership
`;

function rowToUser(r: Record<string, unknown>): User {
  return {
    id: Number(r.id),
    email: String(r.email),
    password: String(r.password),
    membership: r.membership != null ? String(r.membership) : null,
    firstName: r.firstName != null ? String(r.firstName) : null,
    lastName: r.lastName != null ? String(r.lastName) : null,
    about: r.about != null ? String(r.about) : null,
    photo: r.photo != null ? String(r.photo) : null,
    studentEmail: r.studentEmail != null ? String(r.studentEmail) : null,
    country: r.country != null ? String(r.country) : null,
    city: r.city != null ? String(r.city) : null,
    dob: r.dob != null ? String(r.dob) : null,
    spaceWord: r.spaceWord != null ? String(r.spaceWord) : null,
    website: r.website != null ? String(r.website) : null,
    facebook: r.facebook != null ? String(r.facebook) : null,
    twitterX: r.twitterX != null ? String(r.twitterX) : null,
    instagram: r.instagram != null ? String(r.instagram) : null,
    linkedin: r.linkedin != null ? String(r.linkedin) : null,
    comments: r.comments != null ? String(r.comments) : null,
    profileExtra: parseProfileExtra(r.profile_extra != null ? String(r.profile_extra) : null),
    status: r.status != null ? String(r.status) : "active",
    createdAt: r.createdAt != null ? String(r.createdAt) : null,
  };
}

function rowToMailRow(r: Record<string, unknown>): MailRow {
  return {
    id: Number(r.id),
    slug: String(r.slug ?? ""),
    title: String(r.title ?? ""),
    status: String(r.status ?? "active"),
    subject: String(r.subject ?? ""),
    bodyType: String(r.bodyType ?? "plain"),
    bodyPlain: String(r.bodyPlain ?? ""),
    bodyHtml: String(r.bodyHtml ?? ""),
    recipientTypes: String(r.recipientTypes ?? "[]"),
    scheduleMode: String(r.scheduleMode ?? "now"),
    scheduledAt: r.scheduledAt != null ? String(r.scheduledAt) : null,
    scheduleInterval: String(r.scheduleInterval ?? "daily"),
    recurringTime: String(r.recurringTime ?? "09:00"),
    createdAt: r.createdAt != null ? String(r.createdAt) : null,
  };
}

export function getUserByEmail(db: D1Database, email: string): Promise<User | null> {
  const row = db
    .prepare(`SELECT ${USER_SELECT} FROM users u LEFT JOIN memberships m ON m.id = u.membership_id WHERE u.email = ?`)
    .bind(email)
    .first();
  return row.then((r: Record<string, unknown> | null) => (r ? rowToUser(r) : null));
}

export function getUserById(db: D1Database, id: number): Promise<User | null> {
  const row = db
    .prepare(`SELECT ${USER_SELECT} FROM users u LEFT JOIN memberships m ON m.id = u.membership_id WHERE u.id = ?`)
    .bind(id)
    .first();
  return row.then((r: Record<string, unknown> | null) => (r ? rowToUser(r) : null));
}

export function getUsers(db: D1Database): Promise<User[]> {
  return db
    .prepare(`SELECT ${USER_SELECT} FROM users u LEFT JOIN memberships m ON m.id = u.membership_id ORDER BY u.id`)
    .all()
    .then((res: { results?: Record<string, unknown>[] }) =>
      (res.results || []).map((r) => rowToUser(r))
    );
}

/** Map registration form values (member / branch / alumni) to canonical membership names. */
const REGISTRATION_MEMBERSHIP_LABELS: Record<string, string> = {
  member: "Member",
  branch: "Branch",
  alumni: "Alumni & Friends",
};

/** Resolve or create a membership row; returns id, or null if input empty. */
export async function resolveMembershipId(db: D1Database, raw: string | null | undefined): Promise<number | null> {
  if (raw == null || String(raw).trim() === "") return null;
  const trimmed = String(raw).trim();
  const displayName = REGISTRATION_MEMBERSHIP_LABELS[trimmed.toLowerCase()] ?? trimmed;
  const existing = await db
    .prepare("SELECT id FROM memberships WHERE lower(name) = lower(?)")
    .bind(displayName)
    .first<{ id: number }>();
  if (existing) return Number(existing.id);
  const ins = await db.prepare("INSERT INTO memberships (name) VALUES (?)").bind(displayName).run();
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
  /** JSON string for users.profile_extra */
  profileExtraJson?: string | null;
};

export function createUser(db: D1Database, row: CreateUserRow): Promise<{ lastInsertRowid: string }> {
  const profileJson = row.profileExtraJson != null && row.profileExtraJson !== "" ? row.profileExtraJson : "{}";
  const stmt = db
    .prepare(
      `INSERT INTO users (membership_id, firstName, lastName, password, about, photo, email, studentEmail, country, city, dob, spaceWord, website, facebook, twitterX, instagram, linkedin, comments, profile_extra) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      row.membershipId ?? null,
      row.firstName ?? null,
      row.lastName ?? null,
      row.password ?? null,
      row.about ?? null,
      row.photo ?? null,
      row.email ?? null,
      row.studentEmail ?? null,
      row.country ?? null,
      row.city ?? null,
      row.dob ?? null,
      row.spaceWord ?? null,
      row.website ?? null,
      row.facebook ?? null,
      row.twitterX ?? null,
      row.instagram ?? null,
      row.linkedin ?? null,
      row.comments ?? null,
      profileJson
    );
  return stmt.run().then((r: D1Result) => ({ lastInsertRowid: String(r.meta.last_row_id ?? 0) }));
}

export type UpdateUserRow = {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  studentEmail?: string | null;
  country?: string | null;
  city?: string | null;
  dob?: string | null;
  website?: string | null;
  facebook?: string | null;
  twitterX?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
  about?: string | null;
  /** When set, replaces users.profile_extra (JSON string). Omit to leave unchanged. */
  profileExtra?: string | null;
};

export function setUserStatus(
  db: D1Database,
  id: number,
  status: "active" | "suspended"
): Promise<void> {
  return db
    .prepare("UPDATE users SET status = ? WHERE id = ?")
    .bind(status, id)
    .run()
    .then(() => {});
}

/** Membership types with how many users reference each (LEFT JOIN). */
export function getDistinctMemberships(db: D1Database): Promise<{ name: string; count: number }[]> {
  return db
    .prepare(
      `SELECT m.name AS name, COUNT(u.id) AS count
       FROM memberships m
       LEFT JOIN users u ON u.membership_id = m.id
       GROUP BY m.id
       ORDER BY m.name`
    )
    .all<{ name: string; count: number }>()
    .then((res: { results?: { name: string; count: number }[] }) =>
      (res.results || []).map((r) => ({ name: String(r.name), count: Number(r.count) }))
    );
}

export type MembershipWithRegistrationFields = {
  name: string;
  count: number;
  registrationFields: RegistrationFieldDef[];
};

/** Membership list for admin + register: includes parsed registration_fields. */
export function getMembershipsWithRegistrationFields(db: D1Database): Promise<MembershipWithRegistrationFields[]> {
  return db
    .prepare(
      `SELECT m.name AS name, m.registration_fields AS registration_fields, COUNT(u.id) AS count
       FROM memberships m
       LEFT JOIN users u ON u.membership_id = m.id
       GROUP BY m.id
       ORDER BY m.name`
    )
    .all<{ name: string; registration_fields: string | null; count: number }>()
    .then((res: { results?: { name: string; registration_fields: string | null; count: number }[] }) =>
      (res.results || []).map((r) => ({
        name: String(r.name),
        count: Number(r.count),
        registrationFields: parseRegistrationFields(r.registration_fields),
      }))
    );
}

export function getRegistrationFieldsByMembershipId(
  db: D1Database,
  membershipId: number | null
): Promise<RegistrationFieldDef[]> {
  if (membershipId == null) return Promise.resolve([]);
  return db
    .prepare("SELECT registration_fields FROM memberships WHERE id = ?")
    .bind(membershipId)
    .first<{ registration_fields: string | null }>()
    .then((row) => parseRegistrationFields(row?.registration_fields));
}

export function updateMembershipRegistrationFields(
  db: D1Database,
  membershipName: string,
  json: string
): Promise<number> {
  return db
    .prepare("UPDATE memberships SET registration_fields = ? WHERE name = ?")
    .bind(json, membershipName)
    .run()
    .then((r: D1Result) => r.meta.changes ?? 0);
}

export function insertMembership(
  db: D1Database,
  row: {
    name: string;
    description?: string | null;
    permissions?: string | null;
    registrationFieldsJson?: string | null;
  }
): Promise<{ lastInsertRowid: string }> {
  const rf = row.registrationFieldsJson != null ? row.registrationFieldsJson : "[]";
  const stmt = db
    .prepare("INSERT INTO memberships (name, description, permissions, registration_fields) VALUES (?, ?, ?, ?)")
    .bind(row.name, row.description ?? null, row.permissions ?? null, rf);
  return stmt.run().then((r: D1Result) => ({ lastInsertRowid: String(r.meta.last_row_id ?? 0) }));
}

/** Rename a membership type (unique name). */
export function renameMembership(db: D1Database, oldName: string, newName: string): Promise<number> {
  return db
    .prepare("UPDATE memberships SET name = ? WHERE name = ?")
    .bind(newName, oldName)
    .run()
    .then((r: D1Result) => r.meta.changes ?? 0);
}

/**
 * Point all users from one membership to another (or NULL), then delete the source row.
 * Returns users updated count.
 */
export function reassignMembershipAndDelete(
  db: D1Database,
  fromName: string,
  toName: string | null
): Promise<{ usersUpdated: number; deleted: boolean }> {
  return (async () => {
    const from = await db
      .prepare("SELECT id FROM memberships WHERE name = ?")
      .bind(fromName)
      .first<{ id: number }>();
    if (!from) return { usersUpdated: 0, deleted: false };
    const fromId = Number(from.id);
    let toId: number | null = null;
    if (toName != null && String(toName).trim() !== "") {
      const to = await db
        .prepare("SELECT id FROM memberships WHERE name = ?")
        .bind(String(toName).trim())
        .first<{ id: number }>();
      if (!to) return { usersUpdated: 0, deleted: false };
      toId = Number(to.id);
    }
    const upd = await db
      .prepare("UPDATE users SET membership_id = ? WHERE membership_id = ?")
      .bind(toId, fromId)
      .run();
    const usersUpdated = upd.meta.changes ?? 0;
    await db.prepare("DELETE FROM memberships WHERE id = ?").bind(fromId).run();
    return { usersUpdated, deleted: true };
  })();
}

export function updateUser(db: D1Database, id: number, row: UpdateUserRow): Promise<void> {
  const r = row;
  const sets = [
    "firstName = ?",
    "lastName = ?",
    "email = ?",
    "studentEmail = ?",
    "country = ?",
    "city = ?",
    "dob = ?",
    "website = ?",
    "facebook = ?",
    "twitterX = ?",
    "instagram = ?",
    "linkedin = ?",
    "about = ?",
  ];
  const binds: unknown[] = [
    r.firstName ?? null,
    r.lastName ?? null,
    r.email ?? null,
    r.studentEmail ?? null,
    r.country ?? null,
    r.city ?? null,
    r.dob ?? null,
    r.website ?? null,
    r.facebook ?? null,
    r.twitterX ?? null,
    r.instagram ?? null,
    r.linkedin ?? null,
    r.about ?? null,
  ];
  if (r.profileExtra !== undefined) {
    sets.push("profile_extra = ?");
    binds.push(r.profileExtra ?? "{}");
  }
  binds.push(id);
  return db
    .prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...binds)
    .run()
    .then(() => {});
}

export function getPageBySlug(db: D1Database, slug: string): Promise<Page | null> {
  const row = db.prepare("SELECT * FROM pages WHERE slug = ?").bind(slug).first<Page>();
  return row.then((r: Page | null) => (r ? rowToPage(r as unknown as Record<string, unknown>) : null));
}

function rowToPage(r: Record<string, unknown>): Page {
  return {
    id: Number(r.id),
    slug: String(r.slug),
    title: String(r.title),
    content: r.content != null ? String(r.content) : null,
    status: r.status != null ? String(r.status) : null,
    createdAt: r.createdAt != null ? String(r.createdAt) : null,
  };
}

export function getPages(db: D1Database): Promise<Page[]> {
  return db
    .prepare("SELECT * FROM pages ORDER BY id")
    .all<Page>()
    .then((res: { results?: Page[] }) => (res.results || []).map((r) => rowToPage(r as unknown as Record<string, unknown>)));
}

export function createPage(
  db: D1Database,
  row: { title: string; slug: string; content?: string | null; status?: string }
): Promise<{ lastInsertRowid: string }> {
  const stmt = db
    .prepare("INSERT INTO pages (title, slug, content, status) VALUES (?, ?, ?, ?)")
    .bind(row.title, row.slug, row.content ?? null, row.status ?? "active");
  return stmt.run().then((r: D1Result) => ({ lastInsertRowid: String(r.meta.last_row_id ?? 0) }));
}

export function updatePageBySlug(
  db: D1Database,
  oldSlug: string,
  updates: { title: string; slug: string }
): Promise<boolean> {
  return db
    .prepare("UPDATE pages SET title = ?, slug = ? WHERE slug = ?")
    .bind(updates.title, updates.slug, oldSlug)
    .run()
    .then((r: D1Result) => r.meta.changes > 0);
}

export function getSubscriberByEmail(db: D1Database, email: string): Promise<Subscriber | null> {
  const row = db.prepare("SELECT * FROM subscribers WHERE email = ?").bind(email).first();
  return row.then((r: Record<string, unknown> | null) =>
    r ? { id: Number(r.id), email: String(r.email), createdAt: r.createdAt != null ? String(r.createdAt) : null } : null
  );
}

export function createSubscriber(db: D1Database, email: string): Promise<void> {
  return db.prepare("INSERT INTO subscribers (email) VALUES (?)").bind(email).run().then(() => {});
}

export function getNavigation(db: D1Database): Promise<{ selectedLinks: unknown; createdAt: string } | null> {
  const row = db.prepare("SELECT * FROM navigation ORDER BY id DESC LIMIT 1").first();
  return row.then((r: Record<string, unknown> | null) => {
    if (!r) return null;
    const rec = r;
    return {
      selectedLinks: rec.selectedLinks ? JSON.parse(String(rec.selectedLinks)) : null,
      createdAt: String(rec.createdAt ?? ""),
    };
  });
}

export function insertNavigation(db: D1Database, selectedLinks: unknown): Promise<void> {
  return db
    .prepare("INSERT INTO navigation (selectedLinks) VALUES (?)")
    .bind(JSON.stringify(selectedLinks))
    .run()
    .then(() => {});
}

export function getMail(db: D1Database): Promise<MailRow[]> {
  return db
    .prepare(
      `SELECT id, slug, title, status, subject, bodyType, bodyPlain, bodyHtml, recipientTypes, scheduleMode, scheduledAt, scheduleInterval, recurringTime, createdAt FROM mail ORDER BY id`
    )
    .all()
    .then((res: { results?: Record<string, unknown>[] }) =>
      (res.results || []).map((r) => rowToMailRow(r))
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
  const stmt = db
    .prepare(
      `INSERT INTO mail (slug, title, status, subject, bodyType, bodyPlain, bodyHtml, recipientTypes, scheduleMode, scheduledAt, scheduleInterval, recurringTime)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      row.slug,
      row.title,
      row.status ?? "active",
      row.subject,
      row.bodyType,
      row.bodyPlain,
      row.bodyHtml,
      row.recipientTypes,
      row.scheduleMode,
      row.scheduledAt,
      row.scheduleInterval,
      row.recurringTime
    );
  return stmt.run().then((r: D1Result) => ({ lastInsertRowid: String(r.meta.last_row_id ?? 0) }));
}

export function getMailById(db: D1Database, id: number): Promise<MailRow | null> {
  return db
    .prepare(
      `SELECT id, slug, title, status, subject, bodyType, bodyPlain, bodyHtml, recipientTypes, scheduleMode, scheduledAt, scheduleInterval, recurringTime, createdAt FROM mail WHERE id = ?`
    )
    .bind(id)
    .first()
    .then((r: Record<string, unknown> | null) => (r ? rowToMailRow(r) : null));
}

export function updateMailStatus(db: D1Database, id: number, status: string): Promise<void> {
  return db
    .prepare("UPDATE mail SET status = ? WHERE id = ?")
    .bind(status, id)
    .run()
    .then(() => {});
}

export function deleteMail(db: D1Database, id: number): Promise<void> {
  return db.prepare("DELETE FROM mail WHERE id = ?").bind(id).run().then(() => {});
}
