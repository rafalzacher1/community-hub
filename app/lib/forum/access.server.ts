import { can, hasActiveSiteMembershipForGroups, type PermissionUser } from "../permissions";
import type { GroupAccessContext } from "../groups/access.server";
import {
	canViewGroupPage,
	memberMeetsGroupTierRules,
} from "../groups/access.server";
import type { GroupRow } from "../groups/types";
import { isSiteForumEnabled } from "./settings.server";

export type ForumScope = { kind: "site" } | { kind: "group"; group: GroupRow };

export function buildForumResource(
	scope: ForumScope,
	ctx: GroupAccessContext,
): Parameters<typeof can>[2] {
	if (scope.kind === "site") {
		return {
			isSiteWideForum: true,
			visibility: "members",
			memberGroupIds: ctx.memberGroupIds,
		};
	}
	return {
		groupId: String(scope.group.id),
		visibility: scope.group.visibility === "public" ? "public" : "members",
		memberGroupIds: ctx.memberGroupIds,
		isSiteWideForum: false,
	};
}

export async function isForumEnabledForScope(
	db: D1Database,
	scope: ForumScope,
): Promise<boolean> {
	if (scope.kind === "site") return isSiteForumEnabled(db);
	return scope.group.forumEnabled;
}

export function canReadForum(
	user: PermissionUser | null,
	scope: ForumScope,
	ctx: GroupAccessContext,
): boolean {
	if (scope.kind === "group") {
		if (!scope.group.forumEnabled) return false;
		if (!canViewGroupPage(user, scope.group, ctx)) return false;
		if (!memberMeetsGroupTierRules(scope.group, ctx.userTierTypeId)) return false;
		if (scope.group.visibility !== "public") {
			if (!user) return false;
			if (
				!hasActiveSiteMembershipForGroups(user) &&
				user.site_role !== "site_admin"
			) {
				return false;
			}
			if (!ctx.memberGroupIds.includes(String(scope.group.id))) {
				if (user.site_role !== "site_admin") return false;
			}
		}
	}
	if (scope.kind === "site" && !user) return false;

	return can(user, "forum_read", buildForumResource(scope, ctx));
}

export function canPostForum(
	user: PermissionUser | null,
	scope: ForumScope,
	ctx: GroupAccessContext,
): boolean {
	if (!canReadForum(user, scope, ctx)) return false;
	if (scope.kind === "group" && !ctx.memberGroupIds.includes(String(scope.group.id))) {
		if (user?.site_role !== "site_admin") return false;
	}
	return can(user, "forum_post", buildForumResource(scope, ctx));
}

export function canModerateForum(
	user: PermissionUser | null,
	scope: ForumScope,
	ctx: GroupAccessContext,
): boolean {
	if (!canReadForum(user, scope, ctx)) return false;
	return can(user, "forum_moderate", buildForumResource(scope, ctx));
}

export function canReportForum(
	user: PermissionUser | null,
	scope: ForumScope,
	ctx: GroupAccessContext,
): boolean {
	if (!canReadForum(user, scope, ctx)) return false;
	if (!user) return false;
	return can(user, "forum_report", buildForumResource(scope, ctx));
}

export function canEditForumPost(
	user: PermissionUser | null,
	authorId: number,
	scope: ForumScope,
	ctx: GroupAccessContext,
): boolean {
	if (canModerateForum(user, scope, ctx)) return true;
	if (!user) return false;
	return can(user, "forum_edit_own_post", {
		...buildForumResource(scope, ctx),
		ownerId: authorId,
	});
}