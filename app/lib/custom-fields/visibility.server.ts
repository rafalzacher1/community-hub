import { can, type PermissionUser } from "../permissions";
import type { CustomFieldVisibility } from "./types";

export type ProfileViewerRole =
	| "owner"
	| "member"
	| "directory"
	| "admin";

export function resolveProfileViewerRole(input: {
	viewerId: number | null;
	targetMemberId: number;
	viewer: PermissionUser | null;
}): ProfileViewerRole {
	if (input.viewerId != null && input.viewerId === input.targetMemberId) {
		return "owner";
	}
	if (input.viewer && can(input.viewer, "view_admin_directory")) {
		return "admin";
	}
	if (!input.viewer) {
		return "directory";
	}
	if (can(input.viewer, "view_member_directory")) {
		return "directory";
	}
	return "member";
}

export function fieldVisibleToViewer(
	visibility: CustomFieldVisibility,
	viewer: ProfileViewerRole,
): boolean {
	if (viewer === "admin" || viewer === "owner") return true;
	if (visibility === "admin") return false;
	if (viewer === "directory") return visibility === "directory";
	return visibility === "member" || visibility === "directory";
}