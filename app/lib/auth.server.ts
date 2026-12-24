/**
 * Shared auth guards, safe user projection, CSRF, rate limiting, and can() route guards.
 */

import { redirect } from "react-router";
import type { User } from "./db.server";
import { getUserById } from "./db.server";
import { getSession, parseCookie, type SessionContext } from "./session.server";
import { jsonError } from "./api";
import {
	can,
	type GroupMemberRole,
	type MembershipRecordStatus,
	type MembershipStatus,
	MEMBERSHIP_STATUSES,
	permissionUser,
	type PermissionAction,
	type PermissionResource,
	type PermissionUser,
	type SiteRole,
} from "./permissions";

export type {
	PermissionAction,
	PermissionResource,
	PermissionUser,
} from "./permissions";

export const MIN_PASSWORD_LENGTH = 12;
export const BCRYPT_ROUNDS = 12;

const SESSION_COOKIE = "session_id";
const RATE_LIMIT_PREFIX = "ratelimit:";

export type DbSessionContext = SessionContext & {
	cloudflare: { env: { DB: D1Database; SESSION_KV: KVNamespace } };
};

export type SafeUser = Omit<User, "password">;

const ROUTE_CAN_MARKERS = [
	"allowPublicContent",
	"requireCanSession",
	"requireCanDashboard",
	"requireMembersAreaDashboard",
	"requireGroupManageBySlug",
	"requireSiteOrGroupAdminAction",
	"requireCampaignComposer",
] as const;

export function routeUsesCanGuard(source: string): boolean {
	return ROUTE_CAN_MARKERS.some((m) => source.includes(`${m}(`));
}

/** Public pages and unauthenticated auth flows (still records a can() check). */
export function allowPublicContent(
	action: PermissionAction = "view_public",
): void {
	if (!can(null, action)) {
		throw jsonError("Forbidden", 403);
	}
}

export async function buildPermissionUser(
	db: D1Database,
	member: Pick<User, "id" | "siteRole" | "status">,
): Promise<PermissionUser> {
	const msRow = await db
		.prepare(
			`SELECT status FROM memberships WHERE member_id = ? AND ended_at IS NULL
       ORDER BY id DESC LIMIT 1`,
		)
		.bind(member.id)
		.first<{ status: string }>();

	let membership_status: MembershipStatus = null;
	if (
		msRow?.status &&
		(MEMBERSHIP_STATUSES as readonly string[]).includes(msRow.status)
	) {
		membership_status = msRow.status as MembershipRecordStatus;
	} else if (member.status === "suspended") {
		membership_status = "suspended";
	}

	const groups = await db
		.prepare(
			`SELECT CAST(group_id AS TEXT) AS gid, role FROM group_members
       WHERE member_id = ? AND status = 'active'`,
		)
		.bind(member.id)
		.all<{ gid: string; role: string }>();

	const group_roles: Record<string, GroupMemberRole> = {};
	for (const row of groups.results ?? []) {
		const role = row.role;
		if (role === "admin" || role === "moderator" || role === "member") {
			group_roles[row.gid] = role;
		}
	}

	const site_role: SiteRole =
		member.siteRole === "site_admin" ? "site_admin" : "member";

	return permissionUser({
		id: member.id,
		site_role,
		account_status: member.status ?? "active",
		membership_status,
		group_roles,
	});
}

async function loadDbUser(
	request: Request,
	context: DbSessionContext,
): Promise<User | null> {
	const session = await getSession(request, context);
	if (!session) return null;
	const user = await getUserById(context.cloudflare.env.DB, Number(session.id));
	if (!user) return null;
	if (user.status === "suspended") return null;
	return user;
}

/** Dashboard and members-only routes: verified email + active membership (site admins exempt). */
export async function requireMembersAreaDashboard(
	request: Request,
	context: DbSessionContext,
	action: PermissionAction = "view_own_profile",
): Promise<CanSessionResult> {
	const result = await requireCanDashboard(request, context, action);
	if (result.dbUser.siteRole === "site_admin") return result;
	const { canAccessMembersArea, isMemberEmailVerified } = await import(
		"./membership-access.server"
	);
	const verified = await isMemberEmailVerified(context.cloudflare.env.DB, result.dbUser.id);
	if (!canAccessMembersArea(result.dbUser, result.permissionUser, verified)) {
		if (!verified) throw redirect("/awaiting-verification");
		throw redirect("/application-pending");
	}
	return result;
}

export type CanSessionResult = {
	dbUser: User;
	permissionUser: PermissionUser;
};

export async function requireCanSession(
	request: Request,
	context: DbSessionContext,
	action: PermissionAction,
	resource?: PermissionResource,
	failure: Response = jsonError("Unauthorized", 401),
): Promise<CanSessionResult> {
	const dbUser = await loadDbUser(request, context);
	if (!dbUser) throw failure;

	const perm = await buildPermissionUser(context.cloudflare.env.DB, dbUser);
	const res: PermissionResource = {
		ownerId: dbUser.id,
		...resource,
	};
	if (!can(perm, action, res)) {
		throw jsonError("Forbidden", 403);
	}
	return { dbUser, permissionUser: perm };
}

/** Site admin or group admin (any admin group) for grp-scoped comms actions. */
export async function requireSiteOrGroupAdminAction(
	request: Request,
	context: DbSessionContext,
	action: PermissionAction,
	failure: Response = jsonError("Unauthorized", 401),
): Promise<CanSessionResult> {
	const dbUser = await loadDbUser(request, context);
	if (!dbUser) throw failure;
	const permissionUser = await buildPermissionUser(context.cloudflare.env.DB, dbUser);
	const base: PermissionResource = { ownerId: dbUser.id };
	if (can(permissionUser, action, base)) {
		return { dbUser, permissionUser };
	}
	for (const [groupId, role] of Object.entries(permissionUser.group_roles)) {
		if (role !== "admin") continue;
		if (can(permissionUser, action, { ...base, groupId })) {
			return { dbUser, permissionUser };
		}
	}
	throw jsonError("Forbidden", 403);
}

export async function requireCanDashboard(
	request: Request,
	context: DbSessionContext,
	action: PermissionAction,
	resource?: PermissionResource,
): Promise<CanSessionResult> {
	return requireCanSession(
		request,
		context,
		action,
		resource,
		redirect("/login"),
	);
}

export async function requireCanAdmin(
	request: Request,
	context: DbSessionContext,
	unauthenticated: Response = jsonError("Unauthorized", 401),
): Promise<CanSessionResult> {
	return requireCanSession(
		request,
		context,
		"site_admin_operations",
		undefined,
		unauthenticated,
	);
}

export async function requireCanAdminDashboard(
	request: Request,
	context: DbSessionContext,
): Promise<CanSessionResult> {
	return requireCanDashboard(request, context, "site_admin_operations");
}

export async function loadOptionalCanSession(
	request: Request,
	context: DbSessionContext,
): Promise<CanSessionResult | null> {
	const dbUser = await loadDbUser(request, context);
	if (!dbUser) return null;
	const permissionUserResult = await buildPermissionUser(
		context.cloudflare.env.DB,
		dbUser,
	);
	return { dbUser, permissionUser: permissionUserResult };
}

/** @deprecated Prefer `can(permissionUser, "site_admin_operations")`. */
export function isAdmin(user: Pick<User, "siteRole" | "membership">): boolean {
	return user.siteRole === "site_admin";
}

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

export async function enforceRateLimit(
	context: DbSessionContext,
	bucket: string,
	request: Request,
	limit: number,
	windowSeconds: number,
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

export async function requireUser(
	request: Request,
	context: DbSessionContext,
	failure: Response = jsonError("Unauthorized", 401),
): Promise<User> {
	const { dbUser } = await requireCanSession(
		request,
		context,
		"view_own_profile",
		undefined,
		failure,
	);
	return dbUser;
}

export async function requireAdmin(
	request: Request,
	context: DbSessionContext,
	unauthenticated: Response = jsonError("Unauthorized", 401),
): Promise<User> {
	const { dbUser } = await requireCanAdmin(request, context, unauthenticated);
	return dbUser;
}

export async function requireUserDashboard(
	request: Request,
	context: DbSessionContext,
): Promise<User> {
	const { dbUser } = await requireCanDashboard(
		request,
		context,
		"view_own_profile",
	);
	return dbUser;
}

export async function requireAdminDashboard(
	request: Request,
	context: DbSessionContext,
): Promise<User> {
	const { dbUser } = await requireCanAdminDashboard(request, context);
	return dbUser;
}

export async function clearSessionFromRequest(
	request: Request,
	context: SessionContext,
): Promise<void> {
	const cookieHeader = request.headers.get("Cookie");
	const sessionId = parseCookie(cookieHeader)[SESSION_COOKIE];
	if (sessionId) {
		const { deleteSession } = await import("./session.server");
		await deleteSession(context, sessionId);
	}
}

export function assertNotSuspended(user: User): Response | null {
	if (user.status === "suspended") {
		return jsonError("This account has been suspended.", 403);
	}
	return null;
}

export async function assertMemberCan(
	db: D1Database,
	member: User,
	action: PermissionAction,
	resource?: PermissionResource,
): Promise<void> {
	const perm = await buildPermissionUser(db, member);
	if (!can(perm, action, { ownerId: member.id, ...resource })) {
		throw jsonError("Forbidden", 403);
	}
}