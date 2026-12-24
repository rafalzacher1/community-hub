import type { Route } from "./+types/announcements";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import {
	assertCsrf,
	requireSiteOrGroupAdminAction,
	loadOptionalCanSession,
	type DbSessionContext,
} from "../lib/auth.server";
import {
	assertCanManageAnnouncementAudience,
	createAnnouncement,
	deleteAnnouncement,
	getAnnouncementById,
	listActiveAnnouncements,
	listAnnouncementsForAdmin,
	loadAnnouncementViewerContext,
	updateAnnouncement,
	type AnnouncementUpsertInput,
} from "../lib/comms/announcements.server";
import { parseAnnouncementAudience } from "../lib/comms/announcements.types";

function parseUpsert(body: Record<string, unknown>): AnnouncementUpsertInput | null {
	const title = String(body.title ?? "").trim();
	const bodyMd = String(body.bodyMd ?? body.body_md ?? "");
	if (!title || !bodyMd) return null;
	const audRaw = body.audience ?? body.audience_json;
	const audience =
		typeof audRaw === "object" && audRaw
			? parseAnnouncementAudience(JSON.stringify(audRaw))
			: parseAnnouncementAudience(String(audRaw ?? "{}"));
	if (!audience) return null;
	return {
		title,
		bodyMd,
		audience,
		pinned: body.pinned === true || body.pinned === 1,
		publishedAt:
			body.publishedAt != null
				? String(body.publishedAt)
				: body.published_at != null
					? String(body.published_at)
					: null,
		expiresAt:
			body.expiresAt != null
				? String(body.expiresAt)
				: body.expires_at != null
					? String(body.expires_at)
					: null,
	};
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const url = new URL(request.url);
	const scope = url.searchParams.get("scope");
	if (scope === "admin") {
		const { permissionUser } = await requireSiteOrGroupAdminAction(
			request,
			context as DbSessionContext,
			"create_announcement",
		);
		let items = await listAnnouncementsForAdmin(db);
		if (permissionUser.site_role !== "site_admin") {
			const adminGroups = new Set(
				Object.entries(permissionUser.group_roles)
					.filter(([, role]) => role === "admin")
					.map(([gid]) => gid),
			);
			items = items.filter(
				(a) =>
					a.audience.type === "group" &&
					adminGroups.has(String(a.audience.groupId)),
			);
		}
		return jsonResponse({ items });
	}
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const viewer = await loadAnnouncementViewerContext(db, session?.permissionUser ?? null);
	const listScope = scope === "public" ? "public" : "dashboard";
	const items = await listActiveAnnouncements(db, viewer, listScope);
	return jsonResponse({ items });
}

type ActionBody =
	| { action: "create"; input: Record<string, unknown> }
	| { action: "update"; id: number; input: Record<string, unknown> }
	| { action: "delete"; id: number };

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser, permissionUser } = await requireSiteOrGroupAdminAction(
		request,
		context as DbSessionContext,
		"create_announcement",
	);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);
	let body: ActionBody;
	try {
		body = (await request.json()) as ActionBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	if (body.action === "delete") {
		const existing = await getAnnouncementById(db, Number(body.id));
		if (!existing) return jsonError("Not found", 404);
		if (!assertCanManageAnnouncementAudience(permissionUser, existing.audience)) {
			return jsonError("Forbidden", 403);
		}
		await deleteAnnouncement(db, Number(body.id));
		await writeAuditFromRequest(db, request, {
			actorId: dbUser.id,
			action: AuditAction.ANNOUNCEMENT_DELETED,
			entityType: "announcement",
			entityId: Number(body.id),
			before: existing,
		}, env);
		return jsonResponse({ ok: true });
	}

	const payload =
		body.action === "create" || body.action === "update"
			? ((body as { input?: Record<string, unknown> }).input ??
				(body as unknown as Record<string, unknown>))
			: {};
	const input = parseUpsert(payload);
	if (!input) return jsonError("Invalid announcement", 400);
	if (!assertCanManageAnnouncementAudience(permissionUser, input.audience)) {
		return jsonError("Forbidden", 403);
	}

	if (body.action === "create") {
		const id = await createAnnouncement(db, input, dbUser.id);
		await writeAuditFromRequest(db, request, {
			actorId: dbUser.id,
			action: AuditAction.ANNOUNCEMENT_CREATED,
			entityType: "announcement",
			entityId: id,
			after: input,
		}, env);
		return jsonResponse({ ok: true, id });
	}

	if (body.action === "update") {
		const existing = await getAnnouncementById(db, Number(body.id));
		if (!existing) return jsonError("Not found", 404);
		if (!assertCanManageAnnouncementAudience(permissionUser, existing.audience)) {
			return jsonError("Forbidden", 403);
		}
		await updateAnnouncement(db, Number(body.id), input);
		await writeAuditFromRequest(db, request, {
			actorId: dbUser.id,
			action: AuditAction.ANNOUNCEMENT_UPDATED,
			entityType: "announcement",
			entityId: Number(body.id),
			before: existing,
			after: input,
		}, env);
		return jsonResponse({ ok: true });
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;