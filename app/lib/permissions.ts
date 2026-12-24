import {
	type MatrixColumn,
	type PermissionAction,
	type PermissionRule,
	matrixRow,
} from "./permissions-matrix";

export type {
	PermissionAction,
	PermissionRule,
	MatrixColumn,
} from "./permissions-matrix";
export { PERMISSION_MATRIX } from "./permissions-matrix";

/** `members.site_role` */
export type SiteRole = "member" | "site_admin";

/** `memberships.status` */
export const MEMBERSHIP_STATUSES = [
	"pending",
	"active",
	"lapsed",
	"suspended",
] as const;
export type MembershipRecordStatus = (typeof MEMBERSHIP_STATUSES)[number];
export type MembershipStatus = MembershipRecordStatus | null;

/** `group_members.role` */
export const GROUP_MEMBER_ROLES = ["member", "moderator", "admin"] as const;
export type GroupMemberRole = (typeof GROUP_MEMBER_ROLES)[number];

export type PermissionUser = {
	id: string | number;
	site_role: SiteRole;
	account_status: string;
	membership_status: MembershipStatus;
	group_roles: Record<string, GroupMemberRole>;
	is_site_moderator?: boolean;
};

export type PermissionUserInput = Pick<
	PermissionUser,
	"id" | "site_role" | "account_status" | "membership_status"
> & {
	group_roles?: Record<string, GroupMemberRole>;
	is_site_moderator?: boolean;
};

/** Build a `PermissionUser` for `can()` (matches M4 D1 column names). */
export function permissionUser(input: PermissionUserInput): PermissionUser {
	return {
		...input,
		group_roles: input.group_roles ?? {},
	};
}

export type ContentVisibility = "public" | "members" | "private" | "group";

export type PermissionResource = {
	ownerId?: string | number;
	groupId?: string;
	visibility?: ContentVisibility;
	/** User belongs to these groups (for member-scoped group/event/forum access). */
	memberGroupIds?: string[];
	/** Required membership tier id/slug; omit when not tier-gated. */
	requiredTierId?: string | null;
	userTierId?: string | null;
	/** Event is on the public site (guest RSVP by email). */
	isPublicEvent?: boolean;
	/** Forum thread is site-wide (not tied to a single group). */
	isSiteWideForum?: boolean;
	/** Membership/payment type allows checkout while status is pending. */
	paymentTypeAllowsPending?: boolean;
	/** When appointing group roles: group admins may only assign moderators. */
	appointRole?: GroupMemberRole;
	/** Profile field being edited. */
	fieldScope?: "basic" | "custom";
	/** Campaign targets entire site (group admins forbidden). */
	campaignSiteWide?: boolean;
};

/** Actions where group role affects the matrix column (resource.groupId required). */
const GROUP_SCOPED_ACTIONS = new Set<PermissionAction>([
	"edit_group_settings",
	"manage_group_membership",
	"appoint_group_roles",
	"view_private_group",
	"create_group_event",
	"manage_event",
	"view_attendees",
	"check_in_attendees",
	"export_attendees",
	"forum_read",
	"forum_post",
	"forum_moderate",
	"create_announcement",
	"create_campaign",
	"manage_segments",
]);

/** Actions where lapsed members follow the active-member column (notes). */
const LAPSED_AS_MEMBER_ACTIONS = new Set<PermissionAction>([
	"view_public",
	"auth_account_recovery",
	"view_own_profile",
	"edit_own_profile",
	"renew_membership_consents",
	"download_data_request_deletion",
	"pay_membership_ticket",
	"view_own_receipts",
	"view_own_application",
	"withdraw_own_application",
]);

/** Signed-out and pending follow pendingGuest; lapsed otherwise (unless overridden). */
const SIGNED_IN_ONLY_ACTIONS = new Set<PermissionAction>([
	"renew_membership_consents",
	"download_data_request_deletion",
	"view_own_profile",
	"edit_own_profile",
	"view_own_receipts",
	"view_own_application",
	"withdraw_own_application",
	"pay_membership_ticket",
]);

function idsEqual(
	a: string | number | undefined,
	b: string | number | undefined,
): boolean {
	if (a === undefined || b === undefined) return false;
	return String(a) === String(b);
}

export function isSuspended(user: PermissionUser | null): boolean {
	if (!user) return false;
	return (
		user.membership_status === "suspended" ||
		user.account_status === "suspended"
	);
}

function groupRole(
	user: PermissionUser,
	groupId: string | undefined,
): GroupMemberRole | null {
	if (!groupId) return null;
	return user.group_roles[groupId] ?? null;
}

function isGroupAdmin(user: PermissionUser, groupId: string | undefined): boolean {
	return groupRole(user, groupId) === "admin";
}

function isGroupModerator(user: PermissionUser, groupId: string | undefined): boolean {
	const role = groupRole(user, groupId);
	return role === "moderator" || role === "admin";
}

function userInGroup(
	user: PermissionUser,
	groupId: string | undefined,
	resource?: PermissionResource,
): boolean {
	if (!groupId) return false;
	if (!hasActiveSiteMembershipForGroups(user)) return false;
	if (user.group_roles[groupId]) return true;
	return resource?.memberGroupIds?.includes(groupId) ?? false;
}

/** Which matrix column governs this user for the given action/resource. */
export function resolveMatrixColumn(
	user: PermissionUser | null,
	action: PermissionAction,
	resource?: PermissionResource,
): MatrixColumn {
	if (!user) return "pendingGuest";

	if (user.site_role === "site_admin") return "siteAdmin";

	const groupId = resource?.groupId;
	if (groupId && GROUP_SCOPED_ACTIONS.has(action)) {
		if (isGroupAdmin(user, groupId)) return "groupAdmin";
		if (groupRole(user, groupId) === "moderator") return "groupModerator";
	}

	if (user.membership_status === "active") return "member";

	if (user.membership_status === "lapsed") {
		return LAPSED_AS_MEMBER_ACTIONS.has(action) ? "member" : "pendingGuest";
	}

	return "pendingGuest";
}

function memberMeetsTier(resource?: PermissionResource): boolean {
	if (!resource?.requiredTierId) return true;
	if (!resource.userTierId) return false;
	return resource.requiredTierId === resource.userTierId;
}

function memberQualifiesForResource(
	user: PermissionUser,
	resource?: PermissionResource,
): boolean {
	if (user.membership_status !== "active") return false;
	if (!memberMeetsTier(resource)) return false;
	const groupId = resource?.groupId;
	if (groupId && resource?.visibility === "group") {
		return userInGroup(user, groupId, resource);
	}
	if (resource?.visibility === "members" || resource?.visibility === "private") {
		return true;
	}
	if (resource?.visibility === "group" && groupId) {
		return userInGroup(user, groupId, resource);
	}
	return memberMeetsTier(resource);
}

/** Active site membership (or site admin) required for group-scoped privileges. */
export function hasActiveSiteMembershipForGroups(user: PermissionUser): boolean {
	if (user.site_role === "site_admin") return true;
	return user.membership_status === "active";
}

function applyGrp(
	user: PermissionUser,
	resource: PermissionResource | undefined,
	allowModerator: boolean,
): boolean {
	if (!hasActiveSiteMembershipForGroups(user)) return false;
	const groupId = resource?.groupId;
	if (!groupId) return false;
	if (isGroupAdmin(user, groupId)) return true;
	if (allowModerator && groupRole(user, groupId) === "moderator") return true;
	return false;
}

function applyRule(
	rule: PermissionRule,
	user: PermissionUser | null,
	action: PermissionAction,
	resource?: PermissionResource,
): boolean {
	switch (rule) {
		case "yes":
			if (!user && SIGNED_IN_ONLY_ACTIONS.has(action)) return false;
			return true;

		case "no":
			return false;

		case "own":
			if (!user) return false;
			if (resource?.ownerId === undefined) return true;
			return idsEqual(user.id, resource.ownerId);

		case "own_basic_fields":
			if (!user) return false;
			if (resource?.ownerId !== undefined && !idsEqual(user.id, resource.ownerId)) {
				return false;
			}
			if (resource?.fieldScope === "custom" && user.membership_status !== "active") {
				return user.site_role === "site_admin";
			}
			return true;

		case "grp":
			if (!user) return false;
			return applyGrp(user, resource, action === "forum_moderate");

		case "grp_moderators_only":
			if (!user) return false;
			if (!applyGrp(user, resource, false)) return false;
			if (resource?.appointRole === "admin") return user.site_role === "site_admin";
			return (
				resource?.appointRole === "moderator" || resource?.appointRole === undefined
			);

		case "grp_own_group_no_site_wide":
			if (!user) return false;
			if (resource?.campaignSiteWide) return user.site_role === "site_admin";
			return applyGrp(user, resource, false);

		case "qualified_member":
			if (!user) return false;
			if (user.membership_status !== "active") return false;
			return memberQualifiesForResource(user, resource);

		case "public_event_rsvp":
			if (user) {
				if (user.membership_status === "active") {
					return memberQualifiesForResource(user, resource);
				}
				if (
					user.membership_status === "pending" ||
					user.membership_status === "lapsed"
				) {
					return Boolean(resource?.isPublicEvent);
				}
			}
			return Boolean(resource?.isPublicEvent);

		case "pending_pay_if_allowed":
			if (!user) return false;
			if (user.membership_status === "active") return true;
			if (user.membership_status === "pending") {
				return Boolean(resource?.paymentTypeAllowsPending);
			}
			return false;

		case "forum_read_admin":
			return Boolean(user);

		case "forum_read_group":
			if (!user) return false;
			if (resource?.isSiteWideForum) return resource.visibility === "public";
			if (resource?.visibility === "public") return true;
			return applyGrp(user, resource, true);

		case "forum_read_member":
			if (!user || user.membership_status !== "active") return false;
			if (resource?.visibility === "public") return true;
			if (resource?.isSiteWideForum) return true;
			if (resource?.groupId) return userInGroup(user, resource.groupId, resource);
			return true;

		case "forum_read_public":
			return resource?.visibility === "public";

		case "forum_post_admin":
			return Boolean(user);

		case "forum_post_group":
			if (!user) return false;
			if (resource?.isSiteWideForum) return false;
			return applyGrp(user, resource, true);

		case "forum_post_member":
			if (!user || user.membership_status !== "active") return false;
			if (resource?.isSiteWideForum) return true;
			if (resource?.groupId) return userInGroup(user, resource.groupId, resource);
			return true;

		default: {
			const _exhaustive: never = rule;
			return _exhaustive;
		}
	}
}

/**
 * Evaluate whether `user` (null = guest) may perform `action`, optionally in the
 * context of `resource`. Implements the signed-off M4 matrix.
 */
export function can(
	user: PermissionUser | null,
	action: PermissionAction,
	resource?: PermissionResource,
): boolean {
	if (isSuspended(user)) {
		return action === "view_public";
	}

	if (user?.is_site_moderator && !resource?.groupId) {
		if (action === "forum_moderate" || action === "forum_read") {
			return true;
		}
	}

	const column = resolveMatrixColumn(user, action, resource);
	const rule = matrixRow(action).cells[column];
	let allowed = applyRule(rule, user, action, resource);

	if (user && !allowed && action === "forum_moderate" && user.is_site_moderator) {
		allowed = resource?.visibility === "public" || Boolean(resource?.isSiteWideForum);
	}

	return allowed;
}