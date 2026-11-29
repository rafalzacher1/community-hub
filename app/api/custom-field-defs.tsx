import type { Route } from "./+types/custom-field-defs";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import {
	archiveMemberFieldDef,
	listMemberProfileFieldDefs,
	upsertMemberFieldDef,
} from "../lib/custom-fields/defs.server";
import type { CustomFieldType, CustomFieldVisibility } from "../lib/custom-fields/types";

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanSession(request, context as DbSessionContext, "define_custom_fields");
	const defs = await listMemberProfileFieldDefs(context.cloudflare.env.DB);
	return jsonResponse({ defs });
}

type Body = {
	id?: number;
	key: string;
	label: string;
	type: CustomFieldType;
	options?: string[];
	required?: boolean;
	visibility?: CustomFieldVisibility;
	sortOrder?: number;
	archiveId?: number;
};

export async function action({ context, request }: Route.ActionArgs) {
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	await requireCanSession(request, context as DbSessionContext, "define_custom_fields");
	const db = context.cloudflare.env.DB;
	if (request.method === "DELETE") {
		let body: { id?: number };
		try {
			body = (await request.json()) as Body;
		} catch {
			return jsonError("Invalid JSON", 400);
		}
		const id = Number(body.id);
		if (!Number.isFinite(id)) return jsonError("id required", 400);
		const ok = await archiveMemberFieldDef(db, id);
		if (!ok) return jsonError("Not found", 404);
		return jsonResponse({ ok: true });
	}
	if (request.method !== "POST" && request.method !== "PATCH") {
		return jsonError("Method not allowed", 405);
	}
	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	const result = await upsertMemberFieldDef(
		db,
		{
			scope: "member",
			key: body.key,
			label: body.label,
			type: body.type,
			options: body.options,
			required: body.required,
			visibility: body.visibility,
			sortOrder: body.sortOrder,
		},
		body.id != null ? Number(body.id) : undefined,
	);
	if (!result.ok) return jsonError(result.error, 400);
	return jsonResponse({ ok: true, id: result.id });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;