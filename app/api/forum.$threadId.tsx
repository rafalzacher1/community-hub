import type { Route } from "./+types/forum.$threadId";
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
import {
	canEditForumPost,
	canModerateForum,
	canPostForum,
	canReadForum,
	canReportForum,
	isForumEnabledForScope,
} from "../lib/forum/access.server";
import {
	applyModerationAction,
	type ForumModerationAction,
} from "../lib/forum/moderation.server";
import { createForumReport } from "../lib/forum/reports.server";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { followThread, isFollowingThread, unfollowThread } from "../lib/forum/follows.server";
import { renderForumMarkdown } from "../lib/forum/sanitize.server";
import { getForumSettings } from "../lib/forum/settings.server";
import { assertForumPostAllowed, enqueueForumReplyJob } from "../lib/forum/spam.server";
import { forumScopeForThread } from "../lib/forum/scope.server";
import {
	addReply,
	getThreadById,
	listPostsForThread,
	updateOwnPost,
} from "../lib/forum/threads.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const threadId = Number(params.threadId);
	if (!Number.isInteger(threadId)) return jsonError("Not found", 404);
	const thread = await getThreadById(db, threadId);
	if (!thread) return jsonError("Not found", 404);
	const scopeResult = await forumScopeForThread(db, thread);
	if ("ok" in scopeResult) return jsonError("Not found", 404);
	const scope = scopeResult;
	if (!(await isForumEnabledForScope(db, scope))) return jsonError("Not found", 404);

	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadGroupAccessContext(db, session?.dbUser.id ?? null);
	const user = session?.permissionUser ?? null;
	if (!canReadForum(user, scope, ctx)) return jsonError("Not found", 404);

	const includeHidden = canModerateForum(user, scope, ctx);
	const posts = await listPostsForThread(db, threadId, includeHidden);
	const following =
		session?.dbUser.id != null
			? await isFollowingThread(db, threadId, session.dbUser.id)
			: false;

	return jsonResponse({
		thread,
		posts: posts.map((p) => ({ ...p, bodyHtml: renderForumMarkdown(p.bodyMd) })),
		following,
		canPost: canPostForum(user, scope, ctx),
		canModerate: canModerateForum(user, scope, ctx),
		canReport: canReportForum(user, scope, ctx),
	});
}

type Body =
	| { action: "reply"; bodyMd: string }
	| { action: "follow" }
	| { action: "unfollow" }
	| { action: "edit_post"; postId: number; bodyMd: string }
	| { action: "report_post"; postId: number; reason: string }
	| {
			action: "moderate";
			modAction: ForumModerationAction;
			postId?: number;
			reportId?: number;
			reason?: string;
	  };

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;

	const db = context.cloudflare.env.DB;
	const threadId = Number(params.threadId);
	const thread = await getThreadById(db, threadId);
	if (!thread) return jsonError("Not found", 404);
	const scopeResult = await forumScopeForThread(db, thread);
	if ("ok" in scopeResult) return jsonError("Not found", 404);
	const scope = scopeResult;

	const { dbUser: actor, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const ctx = await loadGroupAccessContext(db, actor.id);
	const env = readAuditEnv(context.cloudflare?.env);
	if (!(await isForumEnabledForScope(db, scope))) return jsonError("Not found", 404);

	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}

	if (body.action === "follow" || body.action === "unfollow") {
		if (!canReadForum(permissionUser, scope, ctx)) return jsonError("Forbidden", 403);
		if (body.action === "follow") await followThread(db, threadId, actor.id);
		else await unfollowThread(db, threadId, actor.id);
		return jsonResponse({ ok: true });
	}

	if (body.action === "report_post") {
		if (!canReportForum(permissionUser, scope, ctx)) return jsonError("Forbidden", 403);
		const postId = Number(body.postId);
		if (!Number.isInteger(postId)) return jsonError("Invalid post", 400);
		const owns = await db
			.prepare(`SELECT 1 AS ok FROM forum_posts WHERE id = ? AND thread_id = ?`)
			.bind(postId, threadId)
			.first();
		if (!owns) return jsonError("Not found", 404);
		const created = await createForumReport(db, postId, actor.id, String(body.reason ?? ""));
		if (!created.ok) {
			return jsonError(created.error, created.code === "duplicate" ? 409 : 400);
		}
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.FORUM_POST_REPORTED,
				entityType: "forum_post",
				entityId: postId,
				after: { reportId: created.report.id, threadId },
			},
			env,
		);
		return jsonResponse({ report: created.report });
	}

	if (body.action === "moderate") {
		if (!canModerateForum(permissionUser, scope, ctx)) return jsonError("Forbidden", 403);
		const result = await applyModerationAction(db, {
			actorId: actor.id,
			action: body.modAction,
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
				actorId: actor.id,
				action: AuditAction.FORUM_MODERATION_ACTION,
				entityType: "forum_thread",
				entityId: thread.id,
				after: { action: body.modAction, postId: body.postId ?? null },
			},
			env,
		);
		return jsonResponse({ ok: true });
	}

	if (body.action === "edit_post") {
		const postId = Number(body.postId);
		const bodyMd = String(body.bodyMd ?? "").trim();
		const post = await db
			.prepare(`SELECT author_id FROM forum_posts WHERE id = ? AND thread_id = ?`)
			.bind(postId, threadId)
			.first<{ author_id: number }>();
		if (!post) return jsonError("Not found", 404);
		if (!canEditForumPost(permissionUser, Number(post.author_id), scope, ctx)) {
			return jsonError("Forbidden", 403);
		}
		const settings = await getForumSettings(db);
		const spam = await assertForumPostAllowed(db, actor.id, bodyMd, settings);
		if (!spam.ok) return jsonError(spam.error, 429);
		const updated = await updateOwnPost(db, postId, Number(post.author_id), bodyMd);
		if (!updated.ok) return jsonError(updated.error, 400);
		return jsonResponse({
			post: { ...updated.post, bodyHtml: renderForumMarkdown(updated.post.bodyMd) },
		});
	}

	if (body.action === "reply") {
		if (!canReadForum(permissionUser, scope, ctx)) return jsonError("Forbidden", 403);
		const settings = await getForumSettings(db);
		const bodyMd = String(body.bodyMd ?? "").trim();
		const spam = await assertForumPostAllowed(db, actor.id, bodyMd, settings);
		if (!spam.ok) return jsonError(spam.error, 429);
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