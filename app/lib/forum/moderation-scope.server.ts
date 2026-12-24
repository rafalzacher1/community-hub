import type { GroupAccessContext } from "../groups/access.server";
import type { PermissionUser } from "../permissions";
import { canModerateForum, type ForumScope } from "./access.server";
import { forumScopeForGroup } from "./scope.server";
import type { ForumThreadRow } from "./types";

export type ModerationListFilter = { groupId: number | null | "all" };

export function canUseModerationFilter(
	user: PermissionUser,
	filter: ModerationListFilter,
): boolean {
	if (user.site_role === "site_admin") return true;
	if (filter.groupId === "all") return false;
	if (filter.groupId == null) {
		return Boolean(user.is_site_moderator);
	}
	const role = user.group_roles[String(filter.groupId)];
	return role === "admin" || role === "moderator";
}

export function defaultModerationFilter(user: PermissionUser): ModerationListFilter {
	if (user.site_role === "site_admin") return { groupId: "all" };
	const groupIds = Object.entries(user.group_roles)
		.filter(([, r]) => r === "admin" || r === "moderator")
		.map(([id]) => Number(id));
	if (groupIds.length === 1) return { groupId: groupIds[0]! };
	if (groupIds.length > 1) return { groupId: groupIds[0]! };
	if (user.is_site_moderator) return { groupId: null };
	return { groupId: -1 };
}

export function parseModerationFilterParam(
	user: PermissionUser,
	raw: string | null,
): ModerationListFilter | null {
	if (raw === "all") {
		return user.site_role === "site_admin" ? { groupId: "all" } : null;
	}
	if (raw === "site" || raw === "") {
		if (user.site_role === "site_admin" || user.is_site_moderator) {
			return { groupId: null };
		}
		return null;
	}
	const gid = Number(raw);
	if (!Number.isInteger(gid)) return null;
	if (!canUseModerationFilter(user, { groupId: gid })) return null;
	return { groupId: gid };
}

export function canModerateThread(
	user: PermissionUser | null,
	scope: ForumScope,
	ctx: GroupAccessContext,
): boolean {
	return canModerateForum(user, scope, ctx);
}

export async function scopeForThreadRow(
	db: D1Database,
	thread: ForumThreadRow,
): Promise<ForumScope | null> {
	if (thread.groupId == null) return { kind: "site" };
	const { getGroupById } = await import("../groups/groups.server");
	const group = await getGroupById(db, thread.groupId);
	if (!group) return null;
	return forumScopeForGroup(group);
}