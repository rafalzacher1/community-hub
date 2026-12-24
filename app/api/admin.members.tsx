import type { Route } from "./+types/admin.members";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import { parseAdminDirectoryQuery } from "../lib/members/admin-directory-query.server";
import {
	searchAdminDirectory,
	type AdminDirectoryQuery,
} from "../lib/members/admin-directory.server";
import {
	executeBulkAction,
	parseBulkTargetFromBody,
	type BulkActionPayload,
	previewBulkAction,
} from "../lib/members/bulk-actions.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanSession(request, context as DbSessionContext, "view_admin_directory");
	const db = context.cloudflare.env.DB;
	const result = await searchAdminDirectory(db, parseAdminDirectoryQuery(new URL(request.url)));
	return jsonResponse(result);
}

type ActionBody = {
	action: "bulk_preview" | "bulk_confirm";
	memberIds?: number[];
	filter?: AdminDirectoryQuery;
	payload: BulkActionPayload;
	confirmedAffectedCount?: number;
};

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_admin_directory",
	);
	const db = context.cloudflare.env.DB;
	let body: ActionBody;
	try {
		body = (await request.json()) as ActionBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	const target = parseBulkTargetFromBody({
		memberIds: body.memberIds,
		filter: body.filter,
	});
	if (body.action === "bulk_preview") {
		await requireBulkPermission(request, context as DbSessionContext, body.payload);
		const preview = await previewBulkAction(db, target, body.payload);
		return jsonResponse(preview);
	}
	if (body.action === "bulk_confirm") {
		const count = Number(body.confirmedAffectedCount);
		if (!Number.isInteger(count)) return jsonError("confirmedAffectedCount required", 400);
		await requireBulkPermission(request, context as DbSessionContext, body.payload);
		const executed = await executeBulkAction(db, target, body.payload, count);
		if (!executed.ok) return jsonError(executed.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.MEMBER_BULK_ACTION,
				entityType: "member_bulk",
				entityId: null,
				after: {
					kind: body.payload.kind,
					confirmedAffectedCount: count,
					result: executed.result,
				},
			},
			readAuditEnv(context.cloudflare.env),
		);
		return jsonResponse(executed.result);
	}
	return jsonError("Unknown action", 400);
}

async function requireBulkPermission(
	request: Request,
	context: DbSessionContext,
	payload: BulkActionPayload,
): Promise<void> {
	switch (payload.kind) {
		case "change_membership_type":
		case "change_membership_status":
			await requireCanSession(request, context, "change_member_type_status");
			break;
		case "add_to_group":
		case "remove_from_group":
			await requireCanSession(request, context, "manage_group_membership");
			break;
		case "send_email":
			await requireCanSession(request, context, "site_admin_operations");
			break;
		default: {
			const _x: never = payload;
			throw jsonError("Unknown bulk action", 400);
		}
	}
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;