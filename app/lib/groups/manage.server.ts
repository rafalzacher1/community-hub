import { jsonError } from "../api";
import type { DbSessionContext } from "../auth.server";
import {
	buildPermissionUser,
	requireMembersAreaDashboard,
} from "../auth.server";
import { can, type PermissionUser } from "../permissions";
import { loadGroupAccessContext } from "./access.server";
import { assertManageGroup } from "./membership.server";
import { getGroupBySlug } from "./groups.server";
import type { GroupRow } from "./types";

export type GroupManageContext = {
	group: GroupRow;
	actorId: number;
	permissionUser: PermissionUser;
	memberGroupIds: string[];
};

/** Server-side guard: site admin or group admin for this group only. */
export async function requireGroupManageBySlug(
	request: Request,
	context: DbSessionContext,
	slug: string,
): Promise<GroupManageContext> {
	const { dbUser, permissionUser } = await requireMembersAreaDashboard(
		request,
		context,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, slug);
	if (!group || group.archivedAt) {
		throw jsonError("Not found", 404);
	}
	const accessCtx = await loadGroupAccessContext(db, dbUser.id);
	if (permissionUser.site_role === "site_admin") {
		return {
			group,
			actorId: dbUser.id,
			permissionUser,
			memberGroupIds: accessCtx.memberGroupIds,
		};
	}
	if (!assertManageGroup(permissionUser, group, accessCtx.memberGroupIds)) {
		throw jsonError("Forbidden", 403);
	}
	const resource = {
		groupId: String(group.id),
		memberGroupIds: accessCtx.memberGroupIds,
	};
	if (!can(permissionUser, "manage_group_membership", resource)) {
		throw jsonError("Forbidden", 403);
	}
	return {
		group,
		actorId: dbUser.id,
		permissionUser,
		memberGroupIds: accessCtx.memberGroupIds,
	};
}

export async function canManageGroupSlug(
	db: D1Database,
	memberId: number,
	slug: string,
): Promise<boolean> {
	const group = await getGroupBySlug(db, slug);
	if (!group) return false;
	const userRow = await db
		.prepare(`SELECT id, site_role, account_status FROM members WHERE id = ?`)
		.bind(memberId)
		.first<{ id: number; site_role: string; account_status: string }>();
	if (!userRow) return false;
	const permUser = await buildPermissionUser(db, {
		id: userRow.id,
		siteRole: userRow.site_role === "site_admin" ? "site_admin" : "member",
		status: userRow.account_status,
	});
	if (permUser.site_role === "site_admin") return true;
	const accessCtx = await loadGroupAccessContext(db, memberId);
	return can(permUser, "manage_group_membership", {
		groupId: String(group.id),
		memberGroupIds: accessCtx.memberGroupIds,
	});
}