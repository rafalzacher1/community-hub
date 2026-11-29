import type { Route } from "./+types/events.$slug.attendees";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import {
	canCheckInAttendees,
	canExportAttendees,
	canViewAttendees,
	loadEventViewerContext,
} from "../lib/events/access.server";
import { buildAttendeesCsv } from "../lib/events/attendees-export.server";
import {
	checkInByToken,
	checkInRegistration,
	listEventAttendees,
	markAllGoingNoShowsAfterEvent,
	markRegistrationNoShow,
} from "../lib/events/checkin.server";
import { getEventBySlug } from "../lib/events/events.server";

type Body =
	| { action: "check_in"; registrationId: number }
	| { action: "check_in_token"; token: string }
	| { action: "no_show"; registrationId: number }
	| { action: "no_show_bulk" };

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const event = await getEventBySlug(db, params.slug);
	if (!event) return jsonError("Not found", 404);

	const { permissionUser, dbUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const ctx = await loadEventViewerContext(db, dbUser.id);
	if (!canViewAttendees(permissionUser, event, ctx)) {
		return jsonError("Forbidden", 403);
	}

	const url = new URL(request.url);
	const format = url.searchParams.get("format");
	const q = url.searchParams.get("q") ?? undefined;
	const attendees = await listEventAttendees(db, event.id, q);

	if (format === "csv") {
		if (!canExportAttendees(permissionUser, event, ctx)) {
			return jsonError("Forbidden", 403);
		}
		const env = readAuditEnv(context.cloudflare?.env);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.EVENT_ATTENDEES_EXPORTED,
				entityType: "event",
				entityId: event.id,
				after: { count: attendees.length, slug: event.slug },
			},
			env,
		);
		const body = buildAttendeesCsv(attendees);
		return new Response(body, {
			status: 200,
			headers: {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": `attachment; filename="${event.slug}-attendees.csv"`,
			},
		});
	}

	return jsonResponse({
		eventId: event.id,
		attendees: attendees.map((a) => ({
			id: a.id,
			status: a.status,
			displayName: a.displayName,
			email: a.email,
			memberId: a.memberId,
			checkedInAt: a.checkedInAt,
			checkinToken: canCheckInAttendees(permissionUser, event, ctx)
				? a.checkinToken
				: null,
		})),
		canCheckIn: canCheckInAttendees(permissionUser, event, ctx),
		canExport: canExportAttendees(permissionUser, event, ctx),
	});
}

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;

	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare?.env);
	const event = await getEventBySlug(db, params.slug);
	if (!event) return jsonError("Not found", 404);

	const { permissionUser, dbUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const ctx = await loadEventViewerContext(db, dbUser.id);
	if (!canCheckInAttendees(permissionUser, event, ctx)) {
		return jsonError("Forbidden", 403);
	}

	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	if (body.action === "check_in") {
		const result = await checkInRegistration(
			db,
			event.id,
			body.registrationId,
			dbUser.id,
		);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.EVENT_CHECKED_IN,
				entityType: "event_registration",
				entityId: result.registrationId,
				after: { eventId: event.id, via: "manual" },
			},
			env,
		);
		return jsonResponse({ ok: true, registrationId: result.registrationId });
	}

	if (body.action === "check_in_token") {
		const token = String(body.token ?? "").trim();
		if (!token) return jsonError("Token required.", 400);
		const result = await checkInByToken(db, event.id, token, dbUser.id);
		if (!result.ok) {
			return jsonError(result.error, result.code === "already" ? 409 : 400);
		}
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.EVENT_CHECKED_IN,
				entityType: "event_registration",
				entityId: result.registrationId,
				after: { eventId: event.id, via: "qr_token" },
			},
			env,
		);
		return jsonResponse({ ok: true, registrationId: result.registrationId });
	}

	if (body.action === "no_show") {
		const result = await markRegistrationNoShow(db, event, body.registrationId);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.EVENT_NO_SHOW_MARKED,
				entityType: "event_registration",
				entityId: result.registrationId,
				after: { eventId: event.id },
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (body.action === "no_show_bulk") {
		const count = await markAllGoingNoShowsAfterEvent(db, event);
		return jsonResponse({ ok: true, count });
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;