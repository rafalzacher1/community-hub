/**
 * Shared auth guards, safe user projection, CSRF, and rate limiting.
 */

import { redirect } from "react-router";
import type { User } from "./db.server";
import { getUserById } from "./db.server";
import { getSession, parseCookie, type SessionContext } from "./session.server";
import { jsonError } from "./api";

export const MIN_PASSWORD_LENGTH = 12;
export const BCRYPT_ROUNDS = 12;

const SESSION_COOKIE = "session_id";
const RATE_LIMIT_PREFIX = "ratelimit:";

export type DbSessionContext = SessionContext & {
  cloudflare: { env: { DB: D1Database; SESSION_KV: KVNamespace } };
};

export type SafeUser = Omit<User, "password">;

export function isAdmin(user: Pick<User, "membership">): boolean {
  return (user.membership ?? "").trim().toLowerCase() === "admin";
}

/** Strip password hash before any browser or JSON response. */
export function toSafeUser(user: User): SafeUser {
  const { password: _password, ...safe } = user;
  return safe;
}

function clientIp(request: Request): string {
  return (
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

/**
 * KV-backed fixed-window rate limit. Returns a 429 Response when exceeded.
 */
export async function enforceRateLimit(
  context: DbSessionContext,
  bucket: string,
  request: Request,
  limit: number,
  windowSeconds: number
): Promise<Response | null> {
  const kv = context.cloudflare.env.SESSION_KV;
  const key = `${RATE_LIMIT_PREFIX}${bucket}:${clientIp(request)}`;
  const current = await kv.get(key);
  const count = current ? Number.parseInt(current, 10) : 0;
  if (Number.isFinite(count) && count >= limit) {
    return jsonError("Too many requests. Please try again later.", 429);
  }
  await kv.put(key, String(count + 1), { expirationTtl: windowSeconds });
  return null;
}

/**
 * Origin check for state-changing requests (CSRF mitigation).
 */
export function assertCsrf(request: Request): Response | null {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }
  const origin = request.headers.get("Origin");
  if (!origin) {
    const site = request.headers.get("Sec-Fetch-Site");
    if (site === "same-origin" || site === "none") return null;
    return jsonError("Forbidden", 403);
  }
  const expected = new URL(request.url).origin;
  if (origin !== expected) {
    return jsonError("Forbidden", 403);
  }
  return null;
}

async function loadSessionUser(
  request: Request,
  context: DbSessionContext
): Promise<User | null> {
  const session = await getSession(request, context);
  if (!session) return null;
  const user = await getUserById(context.cloudflare.env.DB, Number(session.id));
  if (!user) return null;
  if (user.status === "suspended") return null;
  return user;
}

/**
 * Require an authenticated, non-suspended user. Throws `failure` when unauthenticated.
 * Pass `redirect("/login")` from dashboard loaders; APIs use the default 401 JSON.
 */
export async function requireUser(
  request: Request,
  context: DbSessionContext,
  failure: Response = jsonError("Unauthorized", 401)
): Promise<User> {
  const user = await loadSessionUser(request, context);
  if (!user) throw failure;
  return user;
}

/** Require admin membership. Throws 403 when authenticated but not admin. */
export async function requireAdmin(
  request: Request,
  context: DbSessionContext,
  unauthenticated: Response = jsonError("Unauthorized", 401)
): Promise<User> {
  const user = await requireUser(request, context, unauthenticated);
  if (!isAdmin(user)) throw jsonError("Forbidden", 403);
  return user;
}

/** Dashboard parent/child loaders: redirect unauthenticated users to login. */
export async function requireUserDashboard(
  request: Request,
  context: DbSessionContext
): Promise<User> {
  return requireUser(request, context, redirect("/login"));
}

export async function requireAdminDashboard(
  request: Request,
  context: DbSessionContext
): Promise<User> {
  return requireAdmin(request, context, redirect("/login"));
}

/** Delete KV session on logout (in addition to clearing the cookie). */
export async function clearSessionFromRequest(
  request: Request,
  context: SessionContext
): Promise<void> {
  const cookieHeader = request.headers.get("Cookie");
  const sessionId = parseCookie(cookieHeader)[SESSION_COOKIE];
  if (sessionId) {
    const { deleteSession } = await import("./session.server");
    await deleteSession(context, sessionId);
  }
}

/** Reject suspended accounts with an explicit message (login). */
export function assertNotSuspended(user: User): Response | null {
  if (user.status === "suspended") {
    return jsonError("This account has been suspended.", 403);
  }
  return null;
}