import type { Route } from "./+types/profile.$userId";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { getMemberAuditSnapshot } from "../lib/db.server";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { jsonResponse, jsonError } from "../lib/api";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import { can } from "../lib/permissions";
import { buildMemberProfileView, updateOwnMemberProfile } from "../lib/services/profile.server";
import type { DirectoryVisibility } from "../lib/custom-fields/types";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const { dbUser: sessionUser, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const userId = params.userId;
	if (!userId) return jsonError("User not found", 404);
	const id = parseInt(userId, 10);
	if (!Number.isFinite(id)) return jsonError("User not found", 404);
	const viewAction =
		sessionUser.id === id ? "view_own_profile" : "view_admin_directory";
	if (!can(permissionUser, viewAction, { ownerId: id })) {
		if (!can(permissionUser, "view_member_directory")) {
			return jsonError("Forbidden", 403);
		}
	}
	const profile = await buildMemberProfileView(
		context.cloudflare.env.DB,
		id,
		permissionUser,
		sessionUser.id,
	);
	if (!profile) return jsonError("User not found", 404);
	return jsonResponse(profile);
}

type UpdateProfileBody = {
	firstName?: string | null;
	lastName?: string | null;
	phone?: string | null;
	bio?: string | null;
	directoryVisibility?: DirectoryVisibility;
	customFields?: Record<string, unknown>;
};

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "PATCH" && request.method !== "POST") {
		return jsonError("Method not allowed", 405);
	}
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser: sessionUser, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const userId = params.userId;
	if (!userId) return jsonError("User not found", 404);
	const id = parseInt(userId, 10);
	if (!Number.isFinite(id)) return jsonError("User not found", 404);
	const editAction = sessionUser.id === id ? "edit_own_profile" : "manage_members_crud";
	if (!can(permissionUser, editAction, { ownerId: id })) {
		return jsonError("Forbidden", 403);
	}
	let body: UpdateProfileBody;
	try {
		body = (await request.json()) as UpdateProfileBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	const db = context.cloudflare.env.DB;
	const adminEdit = sessionUser.id !== id;
	const before = adminEdit ? await getMemberAuditSnapshot(db, id) : null;

	if (sessionUser.id === id) {
		if (
			body.customFields &&
			!can(permissionUser, "edit_own_profile", {
				ownerId: id,
				fieldScope: "custom",
			})
		) {
			return jsonError("Custom fields require active membership.", 403);
		}
		const updated = await updateOwnMemberProfile(db, id, {
			firstName: body.firstName,
			lastName: body.lastName,
			phone: body.phone,
			bio: body.bio,
			directoryVisibility: body.directoryVisibility,
			customFields: body.customFields,
		});
		if (!updated.ok) return jsonError(updated.error, 400);
	} else {
		const updated = await updateOwnMemberProfile(db, id, {
			firstName: body.firstName,
			lastName: body.lastName,
			phone: body.phone,
			bio: body.bio,
			directoryVisibility: body.directoryVisibility,
			customFields: body.customFields,
		});
		if (!updated.ok) return jsonError(updated.error, 400);
	}

	if (adminEdit) {
		const after = await getMemberAuditSnapshot(db, id);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: sessionUser.id,
				action: AuditAction.MEMBER_PROFILE_UPDATED,
				entityType: "member",
				entityId: id,
				before,
				after,
			},
			readAuditEnv(context.cloudflare.env),
		);
	}
	return jsonResponse({ message: "Profile updated" });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;