import { describe, expect, it } from "vitest";
import { permissionUser } from "../app/lib/permissions";
import {
	canPostForum,
	canReadForum,
} from "../app/lib/forum/access.server";
import type { GroupRow } from "../app/lib/groups/types";

function group(overrides: Partial<GroupRow> = {}): GroupRow {
	return {
		id: 5,
		name: "G",
		slug: "g",
		kind: "group",
		description: null,
		visibility: "members",
		joinPolicy: "open",
		parentGroupId: null,
		forumEnabled: true,
		archivedAt: null,
		createdAt: "",
		updatedAt: "",
		membershipTypeIds: [],
		...overrides,
	};
}

const ctxMember = { userTierTypeId: 1, memberGroupIds: ["5"] };
const ctxOutsider = { userTierTypeId: 1, memberGroupIds: [] as string[] };

describe("forum access", () => {
	it("outsider cannot read members-only group forum", () => {
		const user = permissionUser({
			id: 2,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		const scope = { kind: "group" as const, group: group() };
		expect(canReadForum(user, scope, ctxOutsider)).toBe(false);
		expect(canPostForum(user, scope, ctxOutsider)).toBe(false);
	});

	it("lapsed member cannot post in group forum", () => {
		const lapsed = permissionUser({
			id: 3,
			site_role: "member",
			account_status: "active",
			membership_status: "lapsed",
			group_roles: {},
		});
		const scope = { kind: "group" as const, group: group() };
		expect(canPostForum(lapsed, scope, ctxMember)).toBe(false);
	});

	it("group member can read and post when forum enabled", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: { "5": "member" },
		});
		const scope = { kind: "group" as const, group: group() };
		expect(canReadForum(user, scope, ctxMember)).toBe(true);
		expect(canPostForum(user, scope, ctxMember)).toBe(true);
	});

	it("forum disabled on group denies access", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: { "5": "member" },
		});
		const scope = { kind: "group" as const, group: group({ forumEnabled: false }) };
		expect(canReadForum(user, scope, ctxMember)).toBe(false);
	});
});