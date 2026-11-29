import { describe, expect, it } from "vitest";
import { permissionUser } from "../app/lib/permissions";
import {
	canCreateGroupEvent,
	canManageEvent,
	canViewEvent,
	eventQualifiesForMemberList,
} from "../app/lib/events/access.server";
import type { EventRow } from "../app/lib/events/types";

const GROUP = "3";
const TIER = 2;

function event(overrides: Partial<EventRow> = {}): EventRow {
	return {
		id: 1,
		slug: "e",
		title: "Event",
		description: null,
		startsAt: "2026-01-01T12:00:00.000Z",
		endsAt: null,
		timezone: "UTC",
		location: null,
		onlineUrl: null,
		capacity: null,
		waitlistEnabled: false,
		allowGuests: false,
		reminderHoursBefore: 24,
		visibility: "public",
		groupId: null,
		registrationOpensAt: null,
		registrationClosesAt: null,
		status: "published",
		archivedAt: null,
		createdBy: 1,
		createdAt: "",
		updatedAt: "",
		tierTypeIds: [],
		...overrides,
	};
}

const ctxEmpty = { userTierTypeId: null as number | null, memberGroupIds: [] as string[] };
const ctxMember = { userTierTypeId: TIER, memberGroupIds: [GROUP] };
const ctxTier = { userTierTypeId: TIER, memberGroupIds: [] };

describe("event visibility rules", () => {
	it("guest sees public published", () => {
		expect(canViewEvent(null, event({ visibility: "public" }), ctxEmpty)).toBe(true);
		expect(eventQualifiesForMemberList(null, event(), ctxEmpty)).toBe(true);
	});

	it("guest cannot see members-only", () => {
		expect(
			canViewEvent(null, event({ visibility: "members" }), ctxEmpty),
		).toBe(false);
	});

	it("lapsed member cannot see members-only", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "lapsed",
			group_roles: {},
		});
		expect(canViewEvent(user, event({ visibility: "members" }), ctxEmpty)).toBe(false);
	});

	it("pending member cannot see members-only", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "pending",
			group_roles: {},
		});
		expect(canViewEvent(user, event({ visibility: "members" }), ctxEmpty)).toBe(false);
	});

	it("active member sees members-only", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(canViewEvent(user, event({ visibility: "members" }), ctxTier)).toBe(true);
	});

	it("group member sees group-only", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: { [GROUP]: "member" },
		});
		expect(
			canViewEvent(
				user,
				event({ visibility: "group", groupId: 3 }),
				ctxMember,
			),
		).toBe(true);
	});

	it("non-group member cannot see group-only", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(
			canViewEvent(user, event({ visibility: "group", groupId: 3 }), ctxEmpty),
		).toBe(false);
	});

	it("tier member sees tier-restricted", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(
			canViewEvent(
				user,
				event({ visibility: "tiers", tierTypeIds: [TIER] }),
				ctxTier,
			),
		).toBe(true);
	});

	it("wrong tier cannot see tier-restricted", () => {
		const user = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(
			canViewEvent(
				user,
				event({ visibility: "tiers", tierTypeIds: [99] }),
				ctxTier,
			),
		).toBe(false);
	});

	it("draft visible only to editors", () => {
		const member = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(canViewEvent(member, event({ status: "draft" }), ctxEmpty)).toBe(false);
		const admin = permissionUser({
			id: 0,
			site_role: "site_admin",
			account_status: "active",
			membership_status: "active",
			group_roles: {},
		});
		expect(canViewEvent(admin, event({ status: "draft" }), ctxEmpty)).toBe(true);
	});
});

describe("group admin event permissions", () => {
	const ctxGa = { userTierTypeId: 1, memberGroupIds: [GROUP] };
	const groupAdmin = permissionUser({
		id: 2,
		site_role: "member",
		account_status: "active",
		membership_status: "active",
		group_roles: { [GROUP]: "admin" },
	});

	it("group admin can create for own group only", () => {
		expect(canCreateGroupEvent(groupAdmin, 3, ctxGa)).toBe(true);
		expect(canCreateGroupEvent(groupAdmin, 9, ctxGa)).toBe(false);
	});

	it("group admin can manage own group event not org event", () => {
		const own = event({ groupId: 3, visibility: "group" });
		const org = event({ groupId: null });
		expect(canManageEvent(groupAdmin, own, ctxGa)).toBe(true);
		expect(canManageEvent(groupAdmin, org, ctxGa)).toBe(false);
	});
});