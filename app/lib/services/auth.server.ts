import bcrypt from "bcryptjs";
import { BCRYPT_ROUNDS, MIN_PASSWORD_LENGTH } from "../auth.server";
import type { CreateUserRow } from "../db.server";
import {
  createUser,
  getRegistrationFieldsByMembershipId,
  getUserByEmail,
  resolveMembershipId,
} from "../db.server";
import { mapDynamicRegistrationBody } from "../membership-registration-fields";
import { setSession } from "../session.server";

export type RegisterInput = {
  email: string;
  password: string;
  membership?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  about?: string | null;
  photo?: string | null;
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

export type RegisterResult = { ok: true } | { ok: false; error: string };

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function buildLegacyCreateRow(
  email: string,
  hashedPassword: string,
  membershipId: number | null,
  input: RegisterInput
): CreateUserRow {
  return {
    email,
    password: hashedPassword,
    membershipId,
    firstName: input.firstName ?? null,
    lastName: input.lastName ?? null,
    about: input.about ?? null,
    photo: input.photo ?? null,
    studentEmail: input.studentEmail ?? null,
    country: input.country ?? null,
    city: input.city ?? null,
    dob: input.dob ?? null,
    spaceWord: input.spaceWord ?? null,
    website: input.website ?? null,
    facebook: input.facebook ?? null,
    twitterX: input.twitterX ?? null,
    instagram: input.instagram ?? null,
    linkedin: input.linkedin ?? null,
    comments: input.comments ?? null,
    profileExtraJson: "{}",
  };
}

function buildDynamicCreateRow(
  email: string,
  hashedPassword: string,
  membershipId: number | null,
  columns: Record<string, string | null>,
  profileExtra: Record<string, string>
): CreateUserRow {
  return {
    email,
    password: hashedPassword,
    membershipId,
    firstName: columns.firstName ?? null,
    lastName: columns.lastName ?? null,
    about: columns.about ?? null,
    photo: columns.photo ?? null,
    studentEmail: columns.studentEmail ?? null,
    country: columns.country ?? null,
    city: columns.city ?? null,
    dob: columns.dob ?? null,
    spaceWord: columns.spaceWord ?? null,
    website: columns.website ?? null,
    facebook: columns.facebook ?? null,
    twitterX: columns.twitterX ?? null,
    instagram: columns.instagram ?? null,
    linkedin: columns.linkedin ?? null,
    comments: columns.comments ?? null,
    profileExtraJson: JSON.stringify(profileExtra),
  };
}

export async function register(db: D1Database, input: RegisterInput): Promise<RegisterResult> {
  const email = input.email.trim();
  const password = input.password;
  if (!email || !password) return { ok: false, error: "Email and password are required." };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  const firstName = String(input.firstName ?? "").trim();
  const lastName = String(input.lastName ?? "").trim();
  if (!firstName || !lastName) {
    return { ok: false, error: "First name and last name are required." };
  }
  const existing = await getUserByEmail(db, email);
  if (existing) return { ok: false, error: "A user with this email already exists." };
  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const { createUnverifiedMember } = await import("../db.server");
  const typeId = await resolveMembershipId(db, "member");
  const defs = await getRegistrationFieldsByMembershipId(db, typeId);

  if (defs.length > 0) {
    const body = input as unknown as Record<string, unknown>;
    const mapped = mapDynamicRegistrationBody(defs, body);
    if (!mapped.ok) return { ok: false, error: mapped.error };
    const row = buildDynamicCreateRow(email, hashedPassword, null, mapped.columns, mapped.profileExtra);
    row.firstName = firstName;
    row.lastName = lastName;
    await createUnverifiedMember(db, row);
    return { ok: true };
  }

  const row = buildLegacyCreateRow(email, hashedPassword, null, {
    ...input,
    firstName,
    lastName,
  });
  await createUnverifiedMember(db, row);
  return { ok: true };
}

/**
 * Register from a raw request body (JSON or form). Supports dynamic keys for schema-driven memberships.
 */
export async function registerFromBody(db: D1Database, body: Record<string, unknown>): Promise<RegisterResult> {
  const input: RegisterInput = {
    email: String(body.email ?? ""),
    password: String(body.password ?? ""),
    membership: body.membership != null ? String(body.membership) : null,
    firstName: str(body.firstName),
    lastName: str(body.lastName),
    about: str(body.about),
    photo: str(body.photo),
    studentEmail: str(body.studentEmail),
    country: str(body.country),
    city: str(body.city),
    dob: str(body.dob),
    spaceWord: str(body.spaceWord),
    website: str(body.website),
    facebook: str(body.facebook),
    twitterX: str(body.twitterX),
    instagram: str(body.instagram),
    linkedin: str(body.linkedin),
    comments: str(body.comments),
  };
  const membershipId = await resolveMembershipId(db, "member");
  const defs = await getRegistrationFieldsByMembershipId(db, membershipId);
  if (defs.length > 0) {
    Object.assign(input, body);
  }
  return register(db, input);
}

export type LoginResult = { ok: true; sessionId: string } | { ok: false; error: string };

export type LoginContext = { cloudflare: { env: { DB: D1Database; SESSION_KV: KVNamespace } } };

export async function login(
  context: LoginContext,
  email: string,
  password: string
): Promise<LoginResult> {
  const trimmed = email.trim();
  if (!trimmed || !password) return { ok: false, error: "Email and password are required." };
  const user = await getUserByEmail(context.cloudflare.env.DB, trimmed);
  if (!user) return { ok: false, error: "Invalid email or password." };
  if (user.status === "suspended") {
    return { ok: false, error: "This account has been suspended." };
  }
  const { isMemberEmailVerified } = await import("../membership-access.server");
  const verified = await isMemberEmailVerified(context.cloudflare.env.DB, user.id);
  if (!verified) {
    return { ok: false, error: "Verify your email before signing in." };
  }
  const match = await bcrypt.compare(password, user.password);
  if (!match) return { ok: false, error: "Invalid email or password." };
  const { touchMemberLogin } = await import("../db.server");
  await touchMemberLogin(context.cloudflare.env.DB, user.id);
  const { sessionId } = await setSession(context, { id: String(user.id), email: user.email });
  return { ok: true, sessionId };
}
