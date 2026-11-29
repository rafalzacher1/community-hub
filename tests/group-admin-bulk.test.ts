import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { GroupRow } from "../app/lib/groups/types";
import { assertManageGroup } from "../app/lib/groups/membership.server";
import {
	countActiveGroupAdmins,
	removeGroupMember,
	setGroupMemberRole,
} from "../app/lib/groups/membership.server";
import { adminAddOneMemberToGroup } from "../app/lib/groups/bulk.server";
import { canManageGroupSlug } from "../app/lib/groups/manage.server";
import { permissionUser } from "../app/lib/permissions";
import * as groupsServer from "../app/lib/groups/groups.server";

const group: GroupRow = {
	id: 1,
	name: "G",
	slug: "g",
	kind: "group",
	description: null,
	visibility: "members",
	joinPolicy: "request",
	parentGroupId: null,
	forumEnabled: true,
	archivedAt: null,
	createdAt: "",
	updatedAt: "",
	membershipTypeIds: [1],
};

describe("group admin scope", () => {
	it("group admin cannot manage another group (assertManageGroup)", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: { "2": "admin" },
		});
		expect(assertManageGroup(user, group, ["2"])).toBe(false);
	});

	it("canManageGroupSlug is false for wrong group admin", async () => {
		const db = {
			prepare: (sql: string) => ({
				bind: (...args: unknown[]) => ({
					first: async () => {
						if (sql.includes("FROM members")) {
							return { id: 1, site_role: "member", account_status: "active" };
						}
						if (sql.includes("FROM memberships")) {
							return { type_id: 1 };
						}
						if (sql.includes("FROM group_members")) {
							return null;
						}
						return null;
					},
					all: async () => ({ results: [{ gid: "2" }] }),
				}),
			}),
		} as unknown as D1Database;
		vi.spyOn(groupsServer, "getGroupBySlug").mockResolvedValue(group);
		const ok = await canManageGroupSlug(db, 1, "g");
		expect(ok).toBe(false);
	});
});

describe("last group admin protection", () => {
	const members = [
		{
			id: 1,
			group_id: 1,
			member_id: 10,
			role: "admin",
			status: "active",
			joined_at: "x",
		},
	];
	const db = {
		prepare(sql: string) {
			const binds: unknown[] = [];
			const api = {
				bind(...a: unknown[]) {
					binds.push(...a);
					return api;
				},
				async first<T>() {
					if (sql.includes("COUNT(*)")) {
						return { n: 1 } as T;
					}
					if (sql.includes("member_id = ?")) {
						const mid = Number(binds[1]);
						const row = members.find(
							(m) => m.group_id === Number(binds[0]) && m.member_id === mid,
						);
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
				async run() {
					if (sql.includes("DELETE")) return { meta: { changes: 0 } };
					if (sql.includes("SET role")) return { meta: { changes: 0 } };
					return { meta: { changes: 1 } };
				},
			};
			return api;
		},
	} as unknown as D1Database;

	it("blocks demoting the only admin", async () => {
		const r = await setGroupMemberRole(db, 1, 10, "member");
		expect(r.ok).toBe(false);
		expect(r.code).toBe("last_admin");
	});

	it("blocks removing the only admin", async () => {
		const r = await removeGroupMember(db, 1, 10);
		expect(r.ok).toBe(false);
		expect(r.code).toBe("last_admin");
	});

	it("counts active admins", async () => {
		expect(await countActiveGroupAdmins(db, 1)).toBe(1);
	});
});

describe("bulk add eligibility", () => {
	beforeEach(() => {
		vi.spyOn(groupsServer, "getGroupById").mockResolvedValue(group);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("skips pending site membership", async () => {
		const db = {
			prepare: (sql: string) => ({
				bind: (mid: number) => ({
					first: async () => {
						if (sql.includes("FROM memberships")) {
							return { status: "pending", type_id: 1 };
						}
						if (sql.includes("FROM group_members")) return null;
						return null;
					},
				}),
			}),
		} as unknown as D1Database;
		const r = await adminAddOneMemberToGroup(db, group, 5);
		expect(r.ok).toBe(false);
		expect(r.code).toBe("ineligible_status");
	});
});