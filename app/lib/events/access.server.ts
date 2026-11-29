import { loadGroupAccessContext } from "../groups/access.server";
import {
	can,
	hasActiveSiteMembershipForGroups,
	type PermissionResource,
	type PermissionUser,
} from "../permissions";
import type { EventRow, EventVisibility } from "./types";

export type EventViewerContext = {
	userTierTypeId: number | null;
	memberGroupIds: string[];
};

export async function loadEventViewerContext(
	db: D1Database,
	memberId: number | null,
): Promise<EventViewerContext> {
	return loadGroupAccessContext(db, memberId);
}

function mapVisibilityToResource(visibility: EventVisibility): PermissionResource["visibility"] {
	if (visibility === "public") return "public";
	if (visibility === "group") return "group";
	return "members";
}

export function buildEventResource(
	event: EventRow,
	ctx: EventViewerContext,
): PermissionResource {
	return {
		groupId: event.groupId != null ? String(event.groupId) : undefined,
		visibility: mapVisibilityToResource(event.visibility),
		memberGroupIds: ctx.memberGroupIds,
		requiredTierId:
			event.tierTypeIds.length === 1 ? String(event.tierTypeIds[0]) : null,
		userTierId:
			ctx.userTierTypeId != null ? String(ctx.userTierTypeId) : null,
		isPublicEvent: event.visibility === "public",
	};
}

export function memberMeetsEventTiers(event: EventRow, ctx: EventViewerContext): boolean {
	if (event.visibility !== "tiers") return true;
	if (event.tierTypeIds.length === 0) return true;
	if (ctx.userTierTypeId == null) return false;
	return event.tierTypeIds.includes(ctx.userTierTypeId);
}

export function canViewAttendees(
	user: PermissionUser | null,
	event: EventRow,
	ctx: EventViewerContext,
): boolean {
	if (!user) return false;
	return can(user, "view_attendees", buildEventResource(event, ctx));
}

export function canCheckInAttendees(
	user: PermissionUser | null,
	event: EventRow,
	ctx: EventViewerContext,
): boolean {
	if (!user) return false;
	return can(user, "check_in_attendees", buildEventResource(event, ctx));
}

export function canExportAttendees(
	user: PermissionUser | null,
	event: EventRow,
	ctx: EventViewerContext,
): boolean {
	if (!user) return false;
	return can(user, "export_attendees", buildEventResource(event, ctx));
}

export function canManageEvent(
	user: PermissionUser | null,
	event: EventRow,
	ctx: EventViewerContext,
): boolean {
	if (!user) return false;
	if (event.groupId == null) {
		return user.site_role === "site_admin";
	}
	return can(user, "manage_event", {
		...buildEventResource(event, ctx),
		groupId: String(event.groupId),
	});
}

export function canCreateOrgEvent(user: PermissionUser): boolean {
	return can(user, "create_org_event");
}

export function canCreateGroupEvent(
	user: PermissionUser,
	groupId: number,
	ctx: EventViewerContext,
): boolean {
	return can(user, "create_group_event", {
		groupId: String(groupId),
		memberGroupIds: ctx.memberGroupIds,
	});
}

/** Draft / archived listings: editors only. Published: visibility rules. */
export function canViewEvent(
	user: PermissionUser | null,
	event: EventRow,
	ctx: EventViewerContext,
): boolean {
	if (event.archivedAt && !canManageEvent(user, event, ctx)) return false;

	if (event.status === "draft" || event.status === "cancelled") {
		return canManageEvent(user, event, ctx);
	}

	if (event.visibility === "public") {
		return user ? can(user, "view_public") : can(null, "view_public");
	}

	if (!user) return false;

	if (event.visibility === "members") {
		if (!hasActiveSiteMembershipForGroups(user)) return false;
		return can(user, "view_qualifying_events", buildEventResource(event, ctx));
	}

	if (event.visibility === "group") {
		if (!hasActiveSiteMembershipForGroups(user)) return false;
		if (event.groupId == null) return false;
		const resource = buildEventResource(event, ctx);
		return can(user, "view_qualifying_events", resource);
	}

	if (event.visibility === "tiers") {
		if (!hasActiveSiteMembershipForGroups(user)) return false;
		if (!memberMeetsEventTiers(event, ctx)) return false;
		return can(user, "view_qualifying_events", buildEventResource(event, ctx));
	}

	return false;
}

export function eventQualifiesForMemberList(
	user: PermissionUser | null,
	event: EventRow,
	ctx: EventViewerContext,
): boolean {
	if (event.status !== "published" || event.archivedAt) return false;
	return canViewEvent(user, event, ctx);
}