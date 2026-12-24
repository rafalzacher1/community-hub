import type { Route } from "./+types/groups.$slug.forum";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse, jsonError } from "../lib/api";
import {
	assertCsrf,
	loadOptionalCanSession,
	requireCanSession,
	type DbSessionContext,
} from "../lib/auth.server";
import { loadGroupAccessContext } from "../lib/groups/access.server";
import { getGroupBySlug } from "../lib/groups/groups.server";
import {
	canModerateForum,
	canPostForum,
	canReadForum,
	isForumEnabledForScope,
} from "../lib/forum/access.server";
import { forumScopeForGroup } from "../lib/forum/scope.server";
import { renderForumMarkdown } from "../lib/forum/sanitize.server";
import { getForumSettings } from "../lib/forum/settings.server";
import { assertForumPostAllowed, enqueueForumReplyJob } from "../lib/forum/spam.server";
import {
	addReply,
	createThreadWithPost,
	listThreads,
	setThreadLocked,
	setThreadPinned,
} from "../lib/forum/threads.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, params.slug);
	if (!group) return jsonError("Not found", 404);
	const scope = forumScopeForGroup(group);
	if (!(await isForumEnabledForScope(db, scope))) return jsonError("Not found", 404);

	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadGroupAccessContext(db, session?.dbUser.id ?? null);
	const user = session?.permissionUser ?? null;
	if (!canReadForum(user, scope, ctx)) return jsonError("Not found", 404);

	const threads = await listThreads(db, { groupId: group.id });
	return jsonResponse({
		threads,
		canPost: canPostForum(user, scope, ctx),
		canModerate: canModerateForum(user, scope, ctx),
	});
}

type Body =
	| { action: "create_thread"; title: string; bodyMd: string }
	| { action: "reply"; threadId: number; bodyMd: string }
	| { action: "pin"; threadId: number; pinned: boolean }
	| { action: "lock"; threadId: number; locked: boolean };

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;

	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, params.slug);
	if (!group) return jsonError("Not found", 404);
	const scope = forumScopeForGroup(group);
	if (!(await isForumEnabledForScope(db, scope))) return jsonError("Not found", 404);

	const { dbUser: actor, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const ctx = await loadGroupAccessContext(db, actor.id);

	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	const settings = await getForumSettings(db);

	if (body.action === "pin" || body.action === "lock") {
		if (!canModerateForum(permissionUser, scope, ctx)) return jsonError("Forbidden", 403);
		const threadId = Number(body.threadId);
		if (!Number.isInteger(threadId)) return jsonError("Invalid thread", 400);
		if (body.action === "pin") {
			await setThreadPinned(db, threadId, Boolean(body.pinned));
		} else {
			await setThreadLocked(db, threadId, Boolean(body.locked));
		}
		return jsonResponse({ ok: true });
	}

	if (!canPostForum(permissionUser, scope, ctx)) return jsonError("Forbidden", 403);

	if (body.action === "create_thread") {
		const bodyMd = String(body.bodyMd ?? "").trim();
		const spam = await assertForumPostAllowed(db, actor.id, bodyMd, settings);
		if (!spam.ok) return jsonError(spam.error, 429);
		const created = await createThreadWithPost(db, {
			groupId: group.id,
			title: String(body.title ?? ""),
			authorId: actor.id,
			bodyMd,
		});
		if (!created.ok) return jsonError(created.error, 400);
		return jsonResponse({
			thread: created.thread,
			post: { ...created.post, bodyHtml: renderForumMarkdown(created.post.bodyMd) },
		});
	}

	if (body.action === "reply") {
		const bodyMd = String(body.bodyMd ?? "").trim();
		const spam = await assertForumPostAllowed(db, actor.id, bodyMd, settings);
		if (!spam.ok) return jsonError(spam.error, 429);
		const { getThreadById } = await import("../lib/forum/threads.server");
		const thread = await getThreadById(db, Number(body.threadId));
		if (!thread || thread.groupId !== group.id) return jsonError("Not found", 404);
		const replied = await addReply(db, thread, actor.id, bodyMd);
		if (!replied.ok) return jsonError(replied.error, 400);
		await enqueueForumReplyJob(db, replied.post.id);
		return jsonResponse({
			post: { ...replied.post, bodyHtml: renderForumMarkdown(replied.post.bodyMd) },
		});
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;