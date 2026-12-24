import { afterEach, describe, expect, it } from "vitest";
import { can, permissionUser } from "../app/lib/permissions";
import {
	buildForumResource,
	canModerateForum,
	canReportForum,
} from "../app/lib/forum/access.server";
import { forumScopeForGroup } from "../app/lib/forum/scope.server";
import type { GroupRow } from "../app/lib/groups/types";
import { applyModerationAction } from "../app/lib/forum/moderation.server";
import { createForumReport, listOpenReports } from "../app/lib/forum/reports.server";
import { listPostsForThread } from "../app/lib/forum/threads.server";
import { canUseModerationFilter } from "../app/lib/forum/moderation-scope.server";
import { openForumSqliteD1 } from "./helpers/sqlite-forum";

function groupRow(id: number, slug: string): GroupRow {
	return {
		id,
		name: slug,
		slug,
		kind: "group",
		description: null,
		visibility: "members",
		joinPolicy: "open",
		parentGroupId: null,
		forumEnabled: true,
		archivedAt: null,
		membershipTypeIds: [],
		createdAt: "",
		updatedAt: "",
	};
}

const ctxA = { userTierTypeId: null, memberGroupIds: ["1"] };
const ctxB = { userTierTypeId: null, memberGroupIds: ["2"] };

const modGroupA = permissionUser({
	id: 10,
	site_role: "member",
	account_status: "active",
	membership_status: "active",
	group_roles: { "1": "moderator" },
});

const modGroupB = permissionUser({
	id: 11,
	site_role: "member",
	account_status: "active",
	membership_status: "active",
	group_roles: { "2": "moderator" },
});

describe("forum moderation scope", () => {
	it("group A moderator cannot moderate group B forum", () => {
		const scopeB = forumScopeForGroup(groupRow(2, "group-b"));
		expect(canModerateForum(modGroupA, scopeB, ctxA)).toBe(false);
		expect(canModerateForum(modGroupB, scopeB, ctxB)).toBe(true);
	});

	it("moderation queue filter is scoped per group", () => {
		expect(canUseModerationFilter(modGroupA, { groupId: 1 })).toBe(true);
		expect(canUseModerationFilter(modGroupA, { groupId: 2 })).toBe(false);
		expect(canUseModerationFilter(modGroupA, { groupId: "all" })).toBe(false);
	});

	it("members with read access can report", () => {
		const member = permissionUser({
			id: 3,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: { "1": "member" },
		});
		const scope = forumScopeForGroup(groupRow(1, "group-a"));
		expect(canReportForum(member, scope, ctxA)).toBe(true);
		expect(can(member, "forum_moderate", buildForumResource(scope, ctxA))).toBe(false);
	});
});

describe("forum reports and actions (sqlite)", () => {
	const h = () => openForumSqliteD1();
	let dispose: () => void;

	afterEach(() => {
		dispose?.();
	});

	it("dedupes open reports from same member", async () => {
		const { db, dispose: d } = h();
		dispose = d;
		const ins = await db
			.prepare(
				`INSERT INTO forum_threads (group_id, title, author_id) VALUES (1, 'T', 1)`,
			)
			.run();
		const threadId = Number(ins.meta.last_row_id);
		const post = await db
			.prepare(`INSERT INTO forum_posts (thread_id, author_id, body_md) VALUES (?, 1, 'hi')`)
			.bind(threadId)
			.run();
		const postId = Number(post.meta.last_row_id);

		const first = await createForumReport(db, postId, 5, "spam");
		expect(first.ok).toBe(true);
		const dup = await createForumReport(db, postId, 5, "spam again");
		expect(dup.ok).toBe(false);
	});

	it("removed post disappears from public list but remains in moderation log", async () => {
		const { db, dispose: d } = h();
		dispose = d;
		const t = await db
			.prepare(`INSERT INTO forum_threads (group_id, title, author_id) VALUES (1, 'T', 1)`)
			.run();
		const threadId = Number(t.meta.last_row_id);
		const p = await db
			.prepare(`INSERT INTO forum_posts (thread_id, author_id, body_md) VALUES (?, 1, 'body')`)
			.bind(threadId)
			.run();
		const postId = Number(p.meta.last_row_id);

		const visibleBefore = await listPostsForThread(db, threadId, false);
		expect(visibleBefore).toHaveLength(1);

		await applyModerationAction(db, {
			actorId: 99,
			action: "remove_post",
			threadId,
			groupId: 1,
			postId,
		});

		const visibleAfter = await listPostsForThread(db, threadId, false);
		expect(visibleAfter).toHaveLength(0);

		const row = await db
			.prepare(`SELECT status FROM forum_posts WHERE id = ?`)
			.bind(postId)
			.first<{ status: string }>();
		expect(row?.status).toBe("removed");

		const log = await db
			.prepare(`SELECT action FROM forum_moderation_log WHERE post_id = ?`)
			.bind(postId)
			.first<{ action: string }>();
		expect(log?.action).toBe("remove_post");
	});

	it("queue lists only matching group reports", async () => {
		const { db, dispose: d } = h();
		dispose = d;
		const t1 = await db
			.prepare(`INSERT INTO forum_threads (group_id, title, author_id) VALUES (1, 'A', 1)`)
			.run();
		const t2 = await db
			.prepare(`INSERT INTO forum_threads (group_id, title, author_id) VALUES (2, 'B', 1)`)
			.run();
		const p1 = await db
			.prepare(`INSERT INTO forum_posts (thread_id, author_id, body_md) VALUES (?, 1, 'a')`)
			.bind(Number(t1.meta.last_row_id))
			.run();
		const p2 = await db
			.prepare(`INSERT INTO forum_posts (thread_id, author_id, body_md) VALUES (?, 1, 'b')`)
			.bind(Number(t2.meta.last_row_id))
			.run();
		await createForumReport(db, Number(p1.meta.last_row_id), 2, "r1");
		await createForumReport(db, Number(p2.meta.last_row_id), 3, "r2");

		const group1 = await listOpenReports(db, { groupId: 1 });
		expect(group1).toHaveLength(1);
		expect(group1[0]?.groupId).toBe(1);
	});
});