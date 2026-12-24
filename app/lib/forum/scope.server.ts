import { getGroupById } from "../groups/groups.server";
import type { GroupRow } from "../groups/types";
import type { ForumScope } from "./access.server";
import type { ForumThreadRow } from "./types";

export async function forumScopeForThread(
	db: D1Database,
	thread: ForumThreadRow,
): Promise<ForumScope | { ok: false }> {
	if (thread.groupId == null) return { kind: "site" };
	const group = await getGroupById(db, thread.groupId);
	if (!group) return { ok: false };
	return { kind: "group", group };
}

export function forumScopeForGroup(group: GroupRow): ForumScope {
	return { kind: "group", group };
}