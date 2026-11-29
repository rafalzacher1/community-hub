/**
 * Authoritative permission matrix (signed off for M4).
 * Used by can(), exhaustive matrix tests, and docs generation.
 */

export type MatrixColumn =
	| "siteAdmin"
	| "groupAdmin"
	| "groupModerator"
	| "member"
	| "pendingGuest";

/** Machine-readable rule applied after column resolution. */
export type PermissionRule =
	| "yes"
	| "no"
	| "own"
	| "own_basic_fields"
	| "grp"
	| "grp_moderators_only"
	| "grp_own_group_no_site_wide"
	| "qualified_member"
	| "public_event_rsvp"
	| "pending_pay_if_allowed"
	| "forum_read_admin"
	| "forum_read_group"
	| "forum_read_member"
	| "forum_read_public"
	| "forum_post_admin"
	| "forum_post_group"
	| "forum_post_member";

export type PermissionAction =
	| "view_public"
	| "auth_account_recovery"
	| "view_own_profile"
	| "edit_own_profile"
	| "renew_membership_consents"
	| "download_data_request_deletion"
	| "view_member_directory"
	| "view_admin_directory"
	| "manage_members_crud"
	| "approve_reject_memberships"
	| "change_member_type_status"
	| "manage_membership_types"
	| "define_custom_fields"
	| "create_archive_groups"
	| "edit_group_settings"
	| "manage_group_membership"
	| "appoint_group_roles"
	| "join_leave_open_group"
	| "view_private_group"
	| "create_org_event"
	| "create_group_event"
	| "manage_event"
	| "view_qualifying_events"
	| "event_rsvp"
	| "view_attendees"
	| "check_in_attendees"
	| "export_attendees"
	| "forum_read"
	| "forum_post"
	| "forum_edit_own_post"
	| "forum_report"
	| "forum_moderate"
	| "create_announcement"
	| "create_campaign"
	| "manage_segments"
	| "site_admin_operations"
	| "pay_membership_ticket"
	| "view_own_receipts"
	| "view_own_application"
	| "withdraw_own_application";

export type PermissionRow = {
	action: PermissionAction;
	description: string;
	cells: Record<MatrixColumn, PermissionRule>;
};

export const PERMISSION_MATRIX: readonly PermissionRow[] = [
	{
		action: "view_public",
		description: "View public pages, events, groups",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "yes",
		},
	},
	{
		action: "auth_account_recovery",
		description: "Sign up, verify, reset password",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "yes",
		},
	},
	{
		action: "view_own_profile",
		description: "View own profile/membership",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "own",
			pendingGuest: "own",
		},
	},
	{
		action: "edit_own_profile",
		description: "Edit own profile and custom fields",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "own_basic_fields",
			pendingGuest: "own_basic_fields",
		},
	},
	{
		action: "renew_membership_consents",
		description: "Renew own membership, change own consents",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "yes",
		},
	},
	{
		action: "download_data_request_deletion",
		description: "Download own data, request deletion",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "yes",
		},
	},
	{
		action: "view_member_directory",
		description: "View member directory (opted-in only)",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "no",
		},
	},
	{
		action: "view_admin_directory",
		description: "View full admin directory or any member record",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "manage_members_crud",
		description: "Create, edit, suspend or delete members",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "approve_reject_memberships",
		description: "Approve or reject pending memberships",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "change_member_type_status",
		description: "Change a member's type or status",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "manage_membership_types",
		description: "Create or edit membership types",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "define_custom_fields",
		description: "Define custom fields",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "create_archive_groups",
		description: "Create or archive groups",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "edit_group_settings",
		description: "Edit group settings",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "manage_group_membership",
		description: "Add, remove or invite members, approve join requests",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "appoint_group_roles",
		description: "Appoint group admins and moderators",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp_moderators_only",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "join_leave_open_group",
		description: "Join or leave an open group",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "no",
		},
	},
	{
		action: "view_private_group",
		description: "View a members-only or private group",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "grp",
			member: "qualified_member",
			pendingGuest: "no",
		},
	},
	{
		action: "create_org_event",
		description: "Create an org-wide event",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "create_group_event",
		description: "Create an event for their group",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "manage_event",
		description: "Edit, cancel or publish an event",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "view_qualifying_events",
		description: "View members-only or group-only events they qualify for",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "qualified_member",
			pendingGuest: "no",
		},
	},
	{
		action: "event_rsvp",
		description: "RSVP, waitlist, cancel own RSVP",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "qualified_member",
			pendingGuest: "public_event_rsvp",
		},
	},
	{
		action: "view_attendees",
		description: "View attendee list",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "check_in_attendees",
		description: "Check people in",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "export_attendees",
		description: "Export attendee list",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "forum_read",
		description: "Read forum threads",
		cells: {
			siteAdmin: "forum_read_admin",
			groupAdmin: "forum_read_group",
			groupModerator: "forum_read_group",
			member: "forum_read_member",
			pendingGuest: "forum_read_public",
		},
	},
	{
		action: "forum_post",
		description: "Post or reply in the forum",
		cells: {
			siteAdmin: "forum_post_admin",
			groupAdmin: "forum_post_group",
			groupModerator: "forum_post_group",
			member: "forum_post_member",
			pendingGuest: "no",
		},
	},
	{
		action: "forum_edit_own_post",
		description: "Edit or delete own post",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "own",
			pendingGuest: "no",
		},
	},
	{
		action: "forum_report",
		description: "Report a post",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "no",
		},
	},
	{
		action: "forum_moderate",
		description: "Hide, lock, pin or remove any post, resolve reports",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "grp",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "create_announcement",
		description: "Create an announcement",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "create_campaign",
		description: "Create and send a campaign",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp_own_group_no_site_wide",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "manage_segments",
		description: "Manage saved segments",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "grp",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "site_admin_operations",
		description:
			"Import/export members CSV, bulk actions, audit log, GDPR/retention, site settings, pages/navigation, payments/refunds",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "no",
			groupModerator: "no",
			member: "no",
			pendingGuest: "no",
		},
	},
	{
		action: "pay_membership_ticket",
		description: "Pay for own membership or ticket",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "pending_pay_if_allowed",
		},
	},
	{
		action: "view_own_receipts",
		description: "View own receipts",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "own",
			pendingGuest: "own",
		},
	},
	{
		action: "view_own_application",
		description: "View own pending membership application",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "own",
		},
	},
	{
		action: "withdraw_own_application",
		description: "Withdraw own pending membership application",
		cells: {
			siteAdmin: "yes",
			groupAdmin: "yes",
			groupModerator: "yes",
			member: "yes",
			pendingGuest: "own",
		},
	},
];

const byAction = new Map<PermissionAction, PermissionRow>();
for (const row of PERMISSION_MATRIX) {
	byAction.set(row.action, row);
}

export function matrixRow(action: PermissionAction): PermissionRow {
	const row = byAction.get(action);
	if (!row) throw new Error(`Unknown permission action: ${action}`);
	return row;
}