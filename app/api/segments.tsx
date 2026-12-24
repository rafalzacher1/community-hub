import type { Route } from "./+types/segments";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import {
	assertCsrf,
	requireSiteOrGroupAdminAction,
	type DbSessionContext,
} from "../lib/auth.server";
import {
	countSegmentRecipients,
	createSegment,
	deleteSegment,
	getSegment,
	listSegments,
	updateSegment,
} from "../lib/comms/segments.server";
import { parseSegmentRules, type SegmentRules } from "../lib/comms/segments.types";

function parseRules(raw: unknown): SegmentRules {
	if (raw && typeof raw === "object") return parseSegmentRules(JSON.stringify(raw));
	return parseSegmentRules(String(raw ?? "{}"));
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const url = new URL(request.url);
	await requireSiteOrGroupAdminAction(
		request,
		context as DbSessionContext,
		"manage_segments",
	);
	if (url.searchParams.get("preview") === "1") {
		const rules = parseRules(url.searchParams.get("rules") ?? "{}");
		const segmentId = url.searchParams.get("segmentId");
		if (segmentId) {
			const seg = await getSegment(db, Number(segmentId));
			if (!seg) return jsonError("Not found", 404);
			const count = await countSegmentRecipients(db, seg.rules);
			return jsonResponse({ count, rules: seg.rules });
		}
		const count = await countSegmentRecipients(db, rules);
		return jsonResponse({ count, rules });
	}
	const items = await listSegments(db);
	return jsonResponse({ items });
}

type ActionBody =
	| { action: "create"; name: string; rules: unknown }
	| { action: "update"; id: number; name: string; rules: unknown }
	| { action: "delete"; id: number }
	| { action: "preview"; rules: unknown };

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser } = await requireSiteOrGroupAdminAction(
		request,
		context as DbSessionContext,
		"manage_segments",
	);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);
	let body: ActionBody;
	try {
		body = (await request.json()) as ActionBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	if (body.action === "preview") {
		const rules = parseRules(body.rules);
		const count = await countSegmentRecipients(db, rules);
		return jsonResponse({ count, rules });
	}

	if (body.action === "delete") {
		const existing = await getSegment(db, Number(body.id));
		if (!existing) return jsonError("Not found", 404);
		await deleteSegment(db, Number(body.id));
		await writeAuditFromRequest(db, request, {
			actorId: dbUser.id,
			action: AuditAction.SEGMENT_DELETED,
			entityType: "segment",
			entityId: Number(body.id),
			before: existing,
		}, env);
		return jsonResponse({ ok: true });
	}

	const name = String(body.name ?? "").trim();
	const rules = parseRules(body.rules);
	if (!name) return jsonError("Name required", 400);

	if (body.action === "create") {
		const id = await createSegment(db, name, rules, dbUser.id);
		await writeAuditFromRequest(db, request, {
			actorId: dbUser.id,
			action: AuditAction.SEGMENT_CREATED,
			entityType: "segment",
			entityId: id,
			after: { name, rules },
		}, env);
		return jsonResponse({ ok: true, id });
	}

	if (body.action === "update") {
		const existing = await getSegment(db, Number(body.id));
		if (!existing) return jsonError("Not found", 404);
		await updateSegment(db, Number(body.id), name, rules);
		await writeAuditFromRequest(db, request, {
			actorId: dbUser.id,
			action: AuditAction.SEGMENT_UPDATED,
			entityType: "segment",
			entityId: Number(body.id),
			before: existing,
			after: { name, rules },
		}, env);
		return jsonResponse({ ok: true });
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;