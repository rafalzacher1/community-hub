import { describe, expect, it } from "vitest";
import {
	can,
	hasActiveSiteMembershipForGroups,
	permissionUser,
} from "../app/lib/permissions";
import { canDiscoverGroup, canViewGroupPage } from "../app/lib/groups/access.server";
import type { GroupRow } from "../app/lib/groups/types";

const GROUP = "1";

function sampleGroup(overrides: Partial<GroupRow> = {}): GroupRow {
	return {
		id: 1,
		name: "Test",
		slug: "test",
		kind: "group",
		description: null,
		visibility: "members",
		joinPolicy: "request",
		parentGroupId: null,
		forumEnabled: true,
		archivedAt: null,
		createdAt: "",
		updatedAt: "",
		membershipTypeIds: [],
		...overrides,
	};
}

describe("group access and permissions", () => {
	it("lapsed group member loses grp-scoped manage rights", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "lapsed",
			group_roles: { [GROUP]: "admin" },
		});
		expect(hasActiveSiteMembershipForGroups(user)).toBe(false);
		expect(
			can(user, "manage_group_membership", {
				groupId: GROUP,
				memberGroupIds: [GROUP],
			}),
		).toBe(false);
	});

	it("group admin cannot manage another group", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: { "2": "admin" },
		});
		expect(
			can(user, "manage_group_membership", {
				groupId: GROUP,
				memberGroupIds: ["2"],
			}),
		).toBe(false);
	});

	it("invite-only group hidden from guests in directory", () => {
		const g = sampleGroup({ joinPolicy: "invite" });
		expect(canDiscoverGroup(null, g, { memberGroupIds: [], userTierTypeId: null })).toBe(
			false,
		);
	});

	it("request group hidden from guests", () => {
		const g = sampleGroup({ joinPolicy: "request" });
		expect(canDiscoverGroup(null, g, { memberGroupIds: [], userTierTypeId: null })).toBe(
			false,
		);
	});

	it("active member without group membership can discover request groups", () => {
		const g = sampleGroup({ joinPolicy: "request", visibility: "members" });
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(
			canDiscoverGroup(user, g, { memberGroupIds: [], userTierTypeId: 1 }),
		).toBe(true);
	});

	it("lapsed member cannot view members-only group page", () => {
		const g = sampleGroup({ visibility: "members" });
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "lapsed",
			group_roles: { [GROUP]: "member" },
		});
		expect(
			canViewGroupPage(user, g, {
				memberGroupIds: [GROUP],
				userTierTypeId: 1,
			}),
		).toBe(false);
	});

	it("public group visible to guests", () => {
		const g = sampleGroup({ visibility: "public", joinPolicy: "open" });
		expect(
			canViewGroupPage(null, g, { memberGroupIds: [], userTierTypeId: null }),
		).toBe(true);
	});

	it("view_private_group: qualified active member without group membership still allowed", () => {
		const m = permissionUser({
			id: 2,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(
			can(m, "view_private_group", {
				groupId: GROUP,
				memberGroupIds: [],
				visibility: "members",
				userTierId: "1",
				requiredTierId: null,
			}),
		).toBe(true);
	});
});

describe("Grp matrix cells", () => {
	const GROUP_RESOURCE = {
		groupId: GROUP,
		memberGroupIds: [GROUP],
		visibility: "members" as const,
	};

	const grpActions = [
		"edit_group_settings",
		"manage_group_membership",
		"appoint_group_roles",
		"view_private_group",
		"create_group_event",
		"manage_event",
		"view_attendees",
		"check_in_attendees",
		"export_attendees",
		"create_announcement",
		"create_campaign",
		"manage_segments",
	] as const;

	for (const action of grpActions.filter((a) => a !== "view_private_group")) {
		it(`site admin allowed: ${action}`, () => {
			const admin = permissionUser({
				id: 0,
				site_role: "site_admin",
				account_status: "active",
				membership_status: "active",
				group_roles: {},
			});
			expect(can(admin, action, GROUP_RESOURCE)).toBe(true);
		});

		it(`group admin allowed on own group: ${action}`, () => {
			const ga = permissionUser({
				id: 1,
				site_role: "member",
				account_status: "active",
				membership_status: "active",
				group_roles: { [GROUP]: "admin" },
			});
			const allowed =
				action === "appoint_group_roles"
					? can(ga, action, { ...GROUP_RESOURCE, appointRole: "moderator" })
					: can(ga, action, GROUP_RESOURCE);
			expect(allowed).toBe(true);
		});

		it(`plain member denied grp action: ${action}`, () => {
			const resource =
				action === "view_private_group"
					? { ...GROUP_RESOURCE, memberGroupIds: [] }
					: GROUP_RESOURCE;
			const m = permissionUser({
				id: 2,
				site_role: "member",
				account_status: "active",
				membership_status: "active",
				group_roles:
					action === "view_private_group" ? {} : { [GROUP]: "member" },
			});
			expect(can(m, action, resource)).toBe(false);
		});
	}

	it("view_private_group: qualified active site member may view members-only group", () => {
		const m = permissionUser({
			id: 2,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(
			can(m, "view_private_group", {
				groupId: GROUP,
				memberGroupIds: [],
				visibility: "members",
			}),
		).toBe(true);
	});
});