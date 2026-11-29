import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { GroupRow } from "../app/lib/groups/types";
import { joinOpenGroup, requestToJoinGroup } from "../app/lib/groups/membership.server";
import * as groupsServer from "../app/lib/groups/groups.server";

const openGroup: GroupRow = {
	id: 1,
	name: "Open",
	slug: "open",
	kind: "group",
	description: null,
	visibility: "public",
	joinPolicy: "open",
	parentGroupId: null,
	forumEnabled: true,
	archivedAt: null,
	createdAt: "",
	updatedAt: "",
	membershipTypeIds: [],
};

const requestGroup: GroupRow = {
	...openGroup,
	id: 2,
	name: "Request",
	slug: "request",
	joinPolicy: "request",
	visibility: "members",
};

function createGroupsD1Mock() {
	const members: {
		id: number;
		group_id: number;
		member_id: number;
		role: string;
		status: string;
		joined_at: string | null;
	}[] = [];
	let gmId = 0;
	const memberships = new Map<number, { status: string; type_id: number }>([
		[10, { status: "active", type_id: 1 }],
	]);

	const db = {
		prepare(sql: string) {
			const binds: unknown[] = [];
			const api = {
				bind(...args: unknown[]) {
					binds.push(...args);
					return api;
				},
				async first<T>() {
					if (sql.includes("FROM memberships WHERE member_id")) {
						const mid = Number(binds[0]);
						const ms = memberships.get(mid);
						return ms ? ({ status: ms.status, type_id: ms.type_id } as T) : null;
					}
					if (sql.includes("FROM group_members WHERE group_id")) {
						const [gid, mid] = binds.map(Number);
						const row = members.find((m) => m.group_id === gid && m.member_id === mid);
						if (!row) return null;
						return {
							id: row.id,
							group_id: row.group_id,
							member_id: row.member_id,
							role: row.role,
							status: row.status,
							joined_at: row.joined_at,
						} as T;
					}
					return null;
				},
				async all<T>() {
					return { results: [] as T[] };
				},
				async run() {
					if (sql.includes("INSERT INTO group_members")) {
						gmId += 1;
						const status = sql.includes("'requested'") ? "requested" : "active";
						members.push({
							id: gmId,
							group_id: Number(binds[0]),
							member_id: Number(binds[1]),
							role: "member",
							status,
							joined_at: status === "active" ? String(binds[2]) : null,
						});
					}
					if (sql.includes("UPDATE group_members SET status = 'active'")) {
						const row = members.find((m) => m.id === Number(binds[2]));
						if (row) {
							row.status = "active";
							row.joined_at = String(binds[0]);
						}
					}
					if (sql.includes("SET role =")) {
						const row = members.find((m) => m.id === Number(binds[2]));
						if (row) row.role = String(binds[0]);
					}
					if (sql.includes("DELETE FROM group_members")) {
						const id = Number(binds[0]);
						const idx = members.findIndex((m) => m.id === id);
						if (idx >= 0) members.splice(idx, 1);
					}
					return { meta: { changes: 1, last_row_id: gmId } };
				},
			};
			return api;
		},
	} as unknown as D1Database;

	return { db, members, memberships };
}

describe("group join flows", () => {
	beforeEach(() => {
		vi.spyOn(groupsServer, "getGroupById").mockImplementation(async (_db, id) => {
			if (id === 1) return openGroup;
			if (id === 2) return requestGroup;
			return null;
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("open group join creates active membership", async () => {
		const { db, members } = createGroupsD1Mock();
		const res = await joinOpenGroup(db, 1, 10);
		expect(res.ok).toBe(true);
		expect(members.some((m) => m.status === "active")).toBe(true);
	});

	it("request-to-join creates requested row", async () => {
		const { db, members } = createGroupsD1Mock();
		const res = await requestToJoinGroup(db, 2, 10);
		expect(res.ok).toBe(true);
		expect(members.find((m) => m.group_id === 2)?.status).toBe("requested");
	});

	it("lapsed site member cannot join", async () => {
		const { db, memberships } = createGroupsD1Mock();
		memberships.set(10, { status: "lapsed", type_id: 1 });
		const res = await joinOpenGroup(db, 1, 10);
		expect(res.ok).toBe(false);
	});

});