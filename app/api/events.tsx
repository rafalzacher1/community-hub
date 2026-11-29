import type { Route } from "./+types/events";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import {
	assertCsrf,
	loadOptionalCanSession,
	requireCanSession,
	type DbSessionContext,
} from "../lib/auth.server";
import {
	canCreateGroupEvent,
	canCreateOrgEvent,
	canManageEvent,
	loadEventViewerContext,
} from "../lib/events/access.server";
import {
	archiveEvent,
	createEvent,
	eventAuditSnapshot,
	getEventById,
	listEventsRaw,
	setEventStatus,
	updateEvent,
} from "../lib/events/events.server";
import { getRegistrationCounts } from "../lib/events/rsvp.server";
import type { EventUpsertInput } from "../lib/events/types";
import { EVENT_STATUSES, EVENT_VISIBILITIES } from "../lib/events/types";

export async function loader({ context, request }: Route.LoaderArgs) {
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	if (!session) return jsonError("Unauthorized", 401);
	const ctx = await loadEventViewerContext(
		context.cloudflare.env.DB,
		session.dbUser.id,
	);
	const all = await listEventsRaw(context.cloudflare.env.DB);
	const manageable = all.filter((e) => canManageEvent(session.permissionUser, e, ctx));
	const withCounts = await Promise.all(
		manageable.map(async (e) => ({
			...e,
			registrationCounts: await getRegistrationCounts(context.cloudflare.env.DB, e.id),
		})),
	);
	return jsonResponse(withCounts);
}

type Body =
	| ({ action: "create" } & Record<string, unknown>)
	| ({ action: "update"; id: number } & Record<string, unknown>)
	| { action: "publish"; id: number }
	| { action: "cancel"; id: number }
	| { action: "archive"; id: number };

function parseInput(body: Record<string, unknown>): EventUpsertInput | null {
	const visibility = String(body.visibility ?? "members");
	const status = body.status != null ? String(body.status) : undefined;
	if (
		!EVENT_VISIBILITIES.includes(visibility as (typeof EVENT_VISIBILITIES)[number]) ||
		(status &&
			!EVENT_STATUSES.includes(status as (typeof EVENT_STATUSES)[number]))
	) {
		return null;
	}
	const tierTypeIds = Array.isArray(body.tierTypeIds)
		? body.tierTypeIds.map((v) => Number(v)).filter((n) => Number.isInteger(n))
		: [];
	return {
		title: String(body.title ?? ""),
		slug: body.slug != null ? String(body.slug) : undefined,
		description: body.description != null ? String(body.description) : null,
		startsAtLocal: String(body.startsAtLocal ?? body.starts_at_local ?? ""),
		endsAtLocal:
			body.endsAtLocal != null
				? String(body.endsAtLocal)
				: body.ends_at_local != null
					? String(body.ends_at_local)
					: null,
		timezone: String(body.timezone ?? "UTC"),
		location: body.location != null ? String(body.location) : null,
		onlineUrl: body.onlineUrl != null ? String(body.onlineUrl) : null,
		capacity:
			body.capacity != null && body.capacity !== "" ? Number(body.capacity) : null,
		visibility: visibility as EventUpsertInput["visibility"],
		groupId:
			body.groupId != null && body.groupId !== ""
				? Number(body.groupId)
				: null,
		registrationOpensAtLocal:
			body.registrationOpensAtLocal != null
				? String(body.registrationOpensAtLocal)
				: null,
		registrationClosesAtLocal:
			body.registrationClosesAtLocal != null
				? String(body.registrationClosesAtLocal)
				: null,
		status: status as EventUpsertInput["status"],
		tierTypeIds,
		waitlistEnabled: Boolean(body.waitlistEnabled ?? body.waitlist_enabled),
		allowGuests: Boolean(body.allowGuests ?? body.allow_guests),
		reminderHoursBefore:
			body.reminderHoursBefore != null
				? Number(body.reminderHoursBefore)
				: body.reminder_hours_before != null
					? Number(body.reminder_hours_before)
					: undefined,
	};
}

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser: actor, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const ctx = await loadEventViewerContext(db, actor.id);
	const env = readAuditEnv(context.cloudflare?.env);
	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	if (body.action === "create") {
		const input = parseInput(body as Record<string, unknown>);
		if (!input) return jsonError("Invalid payload", 400);
		if (input.groupId != null) {
			if (!canCreateGroupEvent(permissionUser, input.groupId, ctx)) {
				return jsonError("Forbidden", 403);
			}
		} else if (!canCreateOrgEvent(permissionUser)) {
			return jsonError("Forbidden", 403);
		}
		const result = await createEvent(db, input, actor.id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_CREATED,
				entityType: "event",
				entityId: result.event.id,
				after: eventAuditSnapshot(result.event),
			},
			env,
		);
		return jsonResponse(result.event);
	}

	const id = Number((body as { id?: number }).id);
	if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
	const existing = await getEventById(db, id);
	if (!existing) return jsonError("Not found", 404);
	if (!canManageEvent(permissionUser, existing, ctx)) {
		return jsonError("Forbidden", 403);
	}
	const before = eventAuditSnapshot(existing);

	if (body.action === "update") {
		const input = parseInput(body as Record<string, unknown>);
		if (!input) return jsonError("Invalid payload", 400);
		if (existing.groupId != null && input.groupId !== existing.groupId) {
			return jsonError("Cannot move event to another group.", 400);
		}
		if (existing.groupId == null && input.groupId != null) {
			return jsonError("Cannot assign org event to a group.", 400);
		}
		const result = await updateEvent(db, id, input);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_UPDATED,
				entityType: "event",
				entityId: id,
				before,
				after: eventAuditSnapshot(result.event),
			},
			env,
		);
		return jsonResponse(result.event);
	}

	if (body.action === "publish") {
		const result = await setEventStatus(db, id, "published");
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_PUBLISHED,
				entityType: "event",
				entityId: id,
				before,
				after: eventAuditSnapshot(result.event),
			},
			env,
		);
		return jsonResponse(result.event);
	}

	if (body.action === "cancel") {
		const result = await setEventStatus(db, id, "cancelled");
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_CANCELLED,
				entityType: "event",
				entityId: id,
				before,
				after: eventAuditSnapshot(result.event),
			},
			env,
		);
		return jsonResponse(result.event);
	}

	if (body.action === "archive") {
		const result = await archiveEvent(db, id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.EVENT_ARCHIVED,
				entityType: "event",
				entityId: id,
				before,
				after: eventAuditSnapshot(result.event),
			},
			env,
		);
		return jsonResponse(result.event);
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;