import type { Route } from "./+types/forum.moderation";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import { loadGroupAccessContext } from "../lib/groups/access.server";
import { getThreadById } from "../lib/forum/threads.server";
import {
	applyModerationAction,
	FORUM_MODERATION_ACTIONS,
	type ForumModerationAction,
	listModerationLog,
} from "../lib/forum/moderation.server";
import {
	canModerateThread,
	canUseModerationFilter,
	defaultModerationFilter,
	parseModerationFilterParam,
	scopeForThreadRow,
} from "../lib/forum/moderation-scope.server";
import { listOpenReports } from "../lib/forum/reports.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const ctx = await loadGroupAccessContext(db, dbUser.id);

	const url = new URL(request.url);
	const filter =
		parseModerationFilterParam(permissionUser, url.searchParams.get("scope")) ??
		defaultModerationFilter(permissionUser);
	if (filter.groupId === -1 || !canUseModerationFilter(permissionUser, filter)) {
		return jsonError("Forbidden", 403);
	}

	const queue = await listOpenReports(db, { groupId: filter.groupId });
	const log = await listModerationLog(db, { groupId: filter.groupId });

	return jsonResponse({
		filter,
		queue,
		log,
		canPickSite: permissionUser.site_role === "site_admin" || permissionUser.is_site_moderator,
		canPickAll: permissionUser.site_role === "site_admin",
	});
}

type Body = {
	action: ForumModerationAction;
	reportId?: number;
	postId?: number;
	threadId: number;
	reason?: string;
};

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;

	const { dbUser, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare?.env);
	const ctx = await loadGroupAccessContext(db, dbUser.id);

	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	if (!FORUM_MODERATION_ACTIONS.includes(body.action)) {
		return jsonError("Unknown action", 400);
	}

	const threadId = Number(body.threadId);
	if (!Number.isInteger(threadId)) return jsonError("Invalid thread", 400);
	const thread = await getThreadById(db, threadId);
	if (!thread) return jsonError("Not found", 404);
	const scope = await scopeForThreadRow(db, thread);
	if (!scope) return jsonError("Not found", 404);
	if (!canModerateThread(permissionUser, scope, ctx)) return jsonError("Forbidden", 403);

	const result = await applyModerationAction(db, {
		actorId: dbUser.id,
		action: body.action,
		threadId: thread.id,
		groupId: thread.groupId,
		postId: body.postId != null ? Number(body.postId) : undefined,
		reportId: body.reportId != null ? Number(body.reportId) : undefined,
		reason: body.reason,
	});
	if (!result.ok) return jsonError(result.error, 400);

	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.FORUM_MODERATION_ACTION,
			entityType: "forum_thread",
			entityId: thread.id,
			after: {
				action: body.action,
				postId: body.postId ?? null,
				reportId: body.reportId ?? null,
				groupId: thread.groupId,
			},
		},
		env,
	);

	return jsonResponse({ ok: true });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;