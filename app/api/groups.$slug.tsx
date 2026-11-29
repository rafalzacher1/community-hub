import type { Route } from "./+types/groups.$slug";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import {
	assertCsrf,
	loadOptionalCanSession,
	requireCanSession,
	type DbSessionContext,
} from "../lib/auth.server";
import {
	buildGroupResource,
	canViewGroupPage,
	loadGroupAccessContext,
} from "../lib/groups/access.server";
import { getGroupBySlug } from "../lib/groups/groups.server";
import {
	acceptGroupInvite,
	approveJoinRequest,
	assertManageGroup,
	inviteToGroup,
	joinOpenGroup,
	leaveGroup,
	listGroupMembers,
	memberAuditSnapshot,
	rejectJoinRequest,
	removeGroupMember,
	requestToJoinGroup,
	setGroupMemberRole,
} from "../lib/groups/membership.server";
import { can } from "../lib/permissions";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, params.slug);
	if (!group) return jsonError("Not found", 404);

	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const memberId = session?.dbUser.id ?? null;
	const accessCtx = await loadGroupAccessContext(db, memberId);
	const permUser = session
		? session.permissionUser
		: null;

	if (!canViewGroupPage(permUser, group, accessCtx)) {
		return jsonError("Not found", 404);
	}

	const canManage =
		permUser &&
		can(permUser, "manage_group_membership", buildGroupResource(group, accessCtx));

	const members =
		canManage || permUser?.site_role === "site_admin"
			? await listGroupMembers(db, group.id)
			: [];

	const membership = memberId
		? members.find((m) => m.memberId === memberId) ??
		  (await (async () => {
				const row = await db
					.prepare(
						`SELECT id, group_id, member_id, role, status, joined_at FROM group_members
             WHERE group_id = ? AND member_id = ?`,
					)
					.bind(group.id, memberId)
					.first();
				return row
					? {
							id: Number(row.id),
							groupId: group.id,
							memberId,
							role: String(row.role),
							status: String(row.status),
							joinedAt: row.joined_at != null ? String(row.joined_at) : null,
					  }
					: null;
		  })())
		: null;

	return jsonResponse({ group, membership, members: canManage ? members : undefined });
}

type MemberAction =
	| { action: "join" }
	| { action: "request" }
	| { action: "acceptInvite" }
	| { action: "leave" }
	| { action: "approve"; memberId: number }
	| { action: "reject"; memberId: number }
	| { action: "invite"; memberId: number }
	| { action: "setRole"; memberId: number; role: "member" | "moderator" | "admin" }
	| { action: "remove"; memberId: number };

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;

	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, params.slug);
	if (!group || group.archivedAt) return jsonError("Not found", 404);

	const { dbUser: actor, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const accessCtx = await loadGroupAccessContext(db, actor.id);
	const env = readAuditEnv(context.cloudflare?.env);

	let body: MemberAction;
	try {
		body = (await request.json()) as MemberAction;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	const resource = buildGroupResource(group, accessCtx);
	const beforeMembership = await db
		.prepare(
			`SELECT id, group_id, member_id, role, status, joined_at FROM group_members WHERE group_id = ? AND member_id = ?`,
		)
		.bind(group.id, actor.id)
		.first();
	const beforeSnap = beforeMembership
		? memberAuditSnapshot({
				id: Number(beforeMembership.id),
				groupId: group.id,
				memberId: actor.id,
				role: String(beforeMembership.role) as "member",
				status: String(beforeMembership.status) as "active",
				joinedAt:
					beforeMembership.joined_at != null ? String(beforeMembership.joined_at) : null,
		  })
		: null;

	if (body.action === "join") {
		if (!can(permissionUser, "join_leave_open_group")) {
			return jsonError("Forbidden", 403);
		}
		const result = await joinOpenGroup(db, group.id, actor.id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_JOINED,
				entityType: "group_member",
				entityId: group.id,
				before: beforeSnap,
				after: memberAuditSnapshot(result.member ?? null),
			},
			env,
		);
		return jsonResponse({ ok: true, membership: result.member });
	}

	if (body.action === "request") {
		if (!can(permissionUser, "join_leave_open_group")) {
			return jsonError("Forbidden", 403);
		}
		const result = await requestToJoinGroup(db, group.id, actor.id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_REQUESTED,
				entityType: "group_member",
				entityId: group.id,
				before: beforeSnap,
				after: memberAuditSnapshot(result.member ?? null),
			},
			env,
		);
		return jsonResponse({ ok: true, membership: result.member });
	}

	if (body.action === "acceptInvite") {
		if (!can(permissionUser, "join_leave_open_group")) {
			return jsonError("Forbidden", 403);
		}
		const result = await acceptGroupInvite(db, group.id, actor.id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_INVITE_ACCEPTED,
				entityType: "group_member",
				entityId: group.id,
				before: beforeSnap,
				after: memberAuditSnapshot(result.member ?? null),
			},
			env,
		);
		return jsonResponse({ ok: true, membership: result.member });
	}

	if (body.action === "leave") {
		if (!can(permissionUser, "join_leave_open_group")) {
			return jsonError("Forbidden", 403);
		}
		const result = await leaveGroup(db, group.id, actor.id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_LEFT,
				entityType: "group_member",
				entityId: group.id,
				before: beforeSnap,
				after: null,
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (!assertManageGroup(permissionUser, group, accessCtx.memberGroupIds)) {
		return jsonError("Forbidden", 403);
	}

	const targetId = Number(
		"memberId" in body ? body.memberId : NaN,
	);
	if (!Number.isInteger(targetId)) return jsonError("Invalid memberId", 400);

	const targetBefore = await db
		.prepare(
			`SELECT id, group_id, member_id, role, status, joined_at FROM group_members WHERE group_id = ? AND member_id = ?`,
		)
		.bind(group.id, targetId)
		.first();
	const targetBeforeSnap = targetBefore
		? memberAuditSnapshot({
				id: Number(targetBefore.id),
				groupId: group.id,
				memberId: targetId,
				role: String(targetBefore.role) as "member",
				status: String(targetBefore.status) as "active",
				joinedAt:
					targetBefore.joined_at != null ? String(targetBefore.joined_at) : null,
		  })
		: null;

	if (body.action === "approve") {
		const result = await approveJoinRequest(db, group.id, targetId);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_APPROVED,
				entityType: "group_member",
				entityId: group.id,
				before: targetBeforeSnap,
				after: memberAuditSnapshot(result.member ?? null),
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (body.action === "reject") {
		const result = await rejectJoinRequest(db, group.id, targetId);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_REJECTED,
				entityType: "group_member",
				entityId: group.id,
				before: targetBeforeSnap,
				after: null,
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (body.action === "invite") {
		const result = await inviteToGroup(db, group.id, targetId);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_INVITED,
				entityType: "group_member",
				entityId: group.id,
				before: targetBeforeSnap,
				after: memberAuditSnapshot(result.member ?? null),
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (body.action === "setRole") {
		if (
			!can(permissionUser, "appoint_group_roles", {
				...resource,
				appointRole: body.role,
			})
		) {
			return jsonError("Forbidden", 403);
		}
		const result = await setGroupMemberRole(db, group.id, targetId, body.role);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_ROLE_CHANGED,
				entityType: "group_member",
				entityId: group.id,
				before: targetBeforeSnap,
				after: memberAuditSnapshot(result.member ?? null),
			},
			env,
		);
		return jsonResponse({ ok: true, membership: result.member });
	}

	if (body.action === "remove") {
		const result = await removeGroupMember(db, group.id, targetId);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_MEMBER_REMOVED,
				entityType: "group_member",
				entityId: group.id,
				before: targetBeforeSnap,
				after: null,
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;