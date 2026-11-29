import {
	can,
	hasActiveSiteMembershipForGroups,
	type PermissionResource,
	type PermissionUser,
} from "../permissions";
import type { GroupRow } from "./types";

export type GroupAccessContext = {
	userTierTypeId: number | null;
	memberGroupIds: string[];
};

export function buildGroupResource(
	group: GroupRow,
	ctx: GroupAccessContext,
): PermissionResource {
	return {
		groupId: String(group.id),
		visibility: group.visibility === "public" ? "public" : "members",
		memberGroupIds: ctx.memberGroupIds,
		requiredTierId:
			group.membershipTypeIds.length === 1
				? String(group.membershipTypeIds[0])
				: null,
		userTierId:
			ctx.userTierTypeId != null ? String(ctx.userTierTypeId) : null,
	};
}

export function memberMeetsGroupTierRules(
	group: GroupRow,
	userTierTypeId: number | null,
): boolean {
	if (group.membershipTypeIds.length === 0) return true;
	if (userTierTypeId == null) return false;
	return group.membershipTypeIds.includes(userTierTypeId);
}

/** Whether the group page/detail may be shown (not directory listing). */
export function canViewGroupPage(
	user: PermissionUser | null,
	group: GroupRow,
	ctx: GroupAccessContext,
): boolean {
	if (group.archivedAt && user?.site_role !== "site_admin") return false;
	if (!memberMeetsGroupTierRules(group, ctx.userTierTypeId)) return false;

	if (group.visibility === "public") {
		return user ? can(user, "view_public") : can(null, "view_public");
	}

	if (!user) return false;
	if (!hasActiveSiteMembershipForGroups(user) && user.site_role !== "site_admin") {
		return false;
	}
	const resource = buildGroupResource(group, ctx);
	if (can(user, "view_private_group", resource)) return true;
	return ctx.memberGroupIds.includes(String(group.id));
}

/**
 * Whether a group appears in browse/directory lists for this viewer.
 * Invite-only and request-to-join groups stay hidden unless the viewer is already in the group or site admin.
 */
export function canDiscoverGroup(
	user: PermissionUser | null,
	group: GroupRow,
	ctx: GroupAccessContext,
): boolean {
	if (group.archivedAt) return false;
	if (user?.site_role === "site_admin") return true;
	if (ctx.memberGroupIds.includes(String(group.id))) return true;
	if (group.joinPolicy === "invite") return false;
	if (group.joinPolicy === "request" && !user) return false;
	if (group.joinPolicy === "request" && user?.membership_status !== "active") {
		return false;
	}
	if (group.visibility === "public") return true;
	return canViewGroupPage(user, group, ctx);
}

export async function loadGroupAccessContext(
	db: D1Database,
	memberId: number | null,
): Promise<GroupAccessContext> {
	if (!memberId) {
		return { userTierTypeId: null, memberGroupIds: [] };
	}
	const ms = await db
		.prepare(
			`SELECT type_id FROM memberships WHERE member_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1`,
		)
		.bind(memberId)
		.first<{ type_id: number }>();
	const groups = await db
		.prepare(
			`SELECT CAST(group_id AS TEXT) AS gid FROM group_members
       WHERE member_id = ? AND status = 'active'`,
		)
		.bind(memberId)
		.all<{ gid: string }>();
	return {
		userTierTypeId: ms?.type_id ?? null,
		memberGroupIds: (groups.results ?? []).map((r) => r.gid),
	};
}