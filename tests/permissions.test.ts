import { describe, it, expect } from "vitest";

import {
	PERMISSION_MATRIX,
	type MatrixColumn,
	type PermissionAction,
	type PermissionRule,
} from "../app/lib/permissions-matrix";
import {
	can,
	type PermissionResource,
	type PermissionUser,
} from "../app/lib/permissions";

const GROUP = "grp-1";

const COLUMNS: MatrixColumn[] = [
	"siteAdmin",
	"groupAdmin",
	"groupModerator",
	"member",
	"pendingGuest",
];

function archetype(column: MatrixColumn): PermissionUser | null {
	switch (column) {
		case "siteAdmin":
			return {
				id: "site-admin",
				site_role: "site_admin",
				account_status: "active",
				membership_status: "active",
				group_roles: {},
			};
		case "groupAdmin":
			return {
				id: "group-admin",
				site_role: "member",
				account_status: "active",
				membership_status: "active",
				group_roles: { [GROUP]: "admin" },
			};
		case "groupModerator":
			return {
				id: "group-mod",
				site_role: "member",
				account_status: "active",
				membership_status: "active",
				group_roles: { [GROUP]: "moderator" },
			};
		case "member":
			return {
				id: "member",
				site_role: "member",
				account_status: "active",
				membership_status: "active",
				group_roles: { [GROUP]: "member" },
			};
		case "pendingGuest":
			return {
				id: "pending",
				site_role: "member",
				account_status: "active",
				membership_status: "pending",
				group_roles: {},
			};
	}
}

function fixture(
	action: (typeof PERMISSION_MATRIX)[number]["action"],
	user: PermissionUser | null,
): PermissionResource | undefined {
	const ownerId = user?.id ?? "pending";
	const base: PermissionResource = {
		groupId: GROUP,
		ownerId,
		memberGroupIds: [GROUP],
		userTierId: "standard",
		requiredTierId: "standard",
		visibility: "members",
		isPublicEvent: true,
		isSiteWideForum: false,
		paymentTypeAllowsPending: true,
		appointRole: "moderator",
		fieldScope: "basic",
		campaignSiteWide: false,
	};

	switch (action) {
		case "view_private_group":
		case "view_qualifying_events":
			return {
				...base,
				visibility: "group",
				memberGroupIds: user?.membership_status === "active" ? [GROUP] : [],
			};
		case "event_rsvp":
			return {
				...base,
				isPublicEvent: true,
				visibility: "public",
				memberGroupIds: user?.membership_status === "active" ? [GROUP] : [],
			};
		case "forum_read":
			return {
				...base,
				visibility:
					user?.membership_status === "pending" ? "public" : "group",
				isSiteWideForum: false,
			};
		case "forum_post":
			return { ...base, visibility: "group", isSiteWideForum: false };
		case "create_campaign":
			return { ...base, campaignSiteWide: false };
		case "appoint_group_roles":
			return { ...base, appointRole: "moderator" };
		case "edit_own_profile":
			return { ...base, ownerId, fieldScope: "basic" };
		case "view_own_profile":
		case "view_own_receipts":
		case "view_own_application":
		case "withdraw_own_application":
		case "forum_edit_own_post":
			return { ownerId };
		case "pay_membership_ticket":
			return { paymentTypeAllowsPending: true };
		case "site_admin_operations":
		case "view_member_directory":
		case "view_admin_directory":
		case "manage_members_crud":
			return undefined;
		default:
			if (
				action.includes("group") ||
				action.includes("event") ||
				action.includes("forum_moderate") ||
				action.includes("announcement") ||
				action.includes("campaign") ||
				action.includes("segment") ||
				action.includes("attendee")
			) {
				return base;
			}
			return ownerId ? { ownerId } : undefined;
	}
}

function expectAllowed(
	rule: PermissionRule,
	column: MatrixColumn,
	user: PermissionUser | null,
	resource?: PermissionResource,
	action?: PermissionAction,
): boolean {
	if (rule === "no") return false;

	if (rule === "yes") return user !== null || column === "pendingGuest";

	if (rule === "own" || rule === "own_basic_fields") {
		return user !== null;
	}

	if (rule === "grp" || rule === "grp_own_group_no_site_wide") {
		if (action === "forum_moderate") {
			return (
				column === "siteAdmin" ||
				column === "groupAdmin" ||
				column === "groupModerator"
			);
		}
		return column === "siteAdmin" || column === "groupAdmin";
	}

	if (rule === "grp_moderators_only") {
		if (column === "siteAdmin") return true;
		if (column === "groupAdmin") return resource?.appointRole !== "admin";
		return false;
	}

	if (rule === "qualified_member") {
		return (
			column === "siteAdmin" ||
			column === "groupAdmin" ||
			column === "groupModerator" ||
			column === "member"
		);
	}

	if (rule === "public_event_rsvp") {
		return (
			column === "siteAdmin" ||
			column === "groupAdmin" ||
			column === "groupModerator" ||
			column === "member" ||
			column === "pendingGuest"
		);
	}

	if (rule === "pending_pay_if_allowed") {
		return column !== "pendingGuest" ? true : Boolean(user);
	}

	if (rule.startsWith("forum_read")) {
		if (rule === "forum_read_public") return column === "pendingGuest";
		return user !== null;
	}

	if (rule.startsWith("forum_post")) {
		return column !== "pendingGuest" && column !== "member"
			? true
			: column === "member";
	}

	return true;
}

describe("permission matrix (one case per row per role)", () => {
	for (const row of PERMISSION_MATRIX) {
		for (const column of COLUMNS) {
			it(`${row.description} — ${column}`, () => {
				const user = archetype(column);
				const resource = fixture(row.action, user);
				const rule = row.cells[column];
				const expected = expectAllowed(rule, column, user, resource, row.action);
				expect(can(user, row.action, resource)).toBe(expected);
			});
		}
	}
});

describe("permission edge cases (signed-off notes)", () => {
	const lapsed: PermissionUser = {
		id: "lapsed",
		site_role: "member",
		account_status: "active",
		membership_status: "lapsed",
		group_roles: { [GROUP]: "member" },
	};

	it("lapsed member can renew and edit basic profile", () => {
		expect(can(lapsed, "renew_membership_consents")).toBe(true);
		expect(
			can(lapsed, "edit_own_profile", {
				ownerId: "lapsed",
				fieldScope: "basic",
			}),
		).toBe(true);
	});

	it("lapsed member cannot view member directory or post in forum", () => {
		expect(can(lapsed, "view_member_directory")).toBe(false);
		expect(
			can(lapsed, "forum_post", {
				groupId: GROUP,
				memberGroupIds: [GROUP],
				isSiteWideForum: true,
			}),
		).toBe(false);
	});

	it("lapsed member cannot edit custom profile fields", () => {
		expect(
			can(lapsed, "edit_own_profile", {
				ownerId: "lapsed",
				fieldScope: "custom",
			}),
		).toBe(false);
	});

	it("pending member can view and withdraw own application", () => {
		const pending = archetype("pendingGuest")!;
		expect(
			can(pending, "view_own_application", { ownerId: pending.id }),
		).toBe(true);
		expect(
			can(pending, "withdraw_own_application", { ownerId: pending.id }),
		).toBe(true);
	});

	it("guest cannot view own profile but can view public content", () => {
		expect(can(null, "view_own_profile", { ownerId: "x" })).toBe(false);
		expect(can(null, "view_public")).toBe(true);
	});

	it("suspended user may only view public pages", () => {
		const suspended: PermissionUser = {
			id: "suspended",
			site_role: "member",
			account_status: "suspended",
			membership_status: "suspended",
			group_roles: {},
		};
		expect(can(suspended, "view_public")).toBe(true);
		expect(can(suspended, "renew_membership_consents")).toBe(false);
		expect(can(suspended, "forum_report")).toBe(false);
	});

	it("group admin cannot appoint admins, only moderators", () => {
		const ga = archetype("groupAdmin")!;
		expect(
			can(ga, "appoint_group_roles", {
				groupId: GROUP,
				appointRole: "moderator",
			}),
		).toBe(true);
		expect(
			can(ga, "appoint_group_roles", {
				groupId: GROUP,
				appointRole: "admin",
			}),
		).toBe(false);
	});

	it("group admin cannot run site-wide campaigns", () => {
		const ga = archetype("groupAdmin")!;
		expect(
			can(ga, "create_campaign", {
				groupId: GROUP,
				campaignSiteWide: true,
			}),
		).toBe(false);
		expect(
			can(ga, "create_campaign", {
				groupId: GROUP,
				campaignSiteWide: false,
			}),
		).toBe(true);
	});

	it("group admin cannot manage members site-wide", () => {
		const ga = archetype("groupAdmin")!;
		expect(can(ga, "manage_members_crud")).toBe(false);
		expect(can(ga, "site_admin_operations")).toBe(false);
	});

	it("member qualifies for tier-gated events when tier matches", () => {
		const member = archetype("member")!;
		expect(
			can(member, "view_qualifying_events", {
				visibility: "members",
				requiredTierId: "vip",
				userTierId: "standard",
			}),
		).toBe(false);
		expect(
			can(member, "view_qualifying_events", {
				visibility: "members",
				requiredTierId: "vip",
				userTierId: "vip",
			}),
		).toBe(true);
	});

	it("guest may RSVP only to public events", () => {
		expect(
			can(null, "event_rsvp", {
				isPublicEvent: true,
				visibility: "public",
			}),
		).toBe(true);
		expect(
			can(null, "event_rsvp", {
				isPublicEvent: false,
				visibility: "members",
			}),
		).toBe(false);
	});

	it("pending may pay when membership type allows", () => {
		const pending = archetype("pendingGuest")!;
		expect(
			can(pending, "pay_membership_ticket", {
				paymentTypeAllowsPending: true,
			}),
		).toBe(true);
		expect(
			can(pending, "pay_membership_ticket", {
				paymentTypeAllowsPending: false,
			}),
		).toBe(false);
	});

	it("site-wide moderator can moderate public and site-wide forum", () => {
		const mod: PermissionUser = {
			id: "site-mod",
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
			is_site_moderator: true,
		};
		expect(
			can(mod, "forum_moderate", {
				isSiteWideForum: true,
				visibility: "public",
			}),
		).toBe(true);
		expect(
			can(mod, "forum_moderate", {
				groupId: GROUP,
				visibility: "group",
			}),
		).toBe(false);
	});
});