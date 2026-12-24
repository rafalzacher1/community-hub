import type { Route } from "./+types/$threadId";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../../lib/auth.server";
import { loadGroupAccessContext } from "../../../lib/groups/access.server";
import {
	canModerateForum,
	canPostForum,
	canReadForum,
	canReportForum,
	isForumEnabledForScope,
} from "../../../lib/forum/access.server";
import ForumThreadToolbar from "../../../components/forum/ForumThreadToolbar";
import { forumScopeForThread } from "../../../lib/forum/scope.server";
import { renderForumMarkdown } from "../../../lib/forum/sanitize.server";
import { getThreadById, listPostsForThread } from "../../../lib/forum/threads.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const threadId = Number(params.threadId);
	const thread = await getThreadById(db, threadId);
	if (!thread) throw new Response("Not found", { status: 404 });
	const scopeResult = await forumScopeForThread(db, thread);
	if ("ok" in scopeResult) throw new Response("Not found", { status: 404 });
	if (scopeResult.kind !== "site") throw new Response("Not found", { status: 404 });
	if (!(await isForumEnabledForScope(db, scopeResult))) throw new Response("Not found", { status: 404 });

	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadGroupAccessContext(db, session?.dbUser.id ?? null);
	const user = session?.permissionUser ?? null;
	if (!canReadForum(user, scopeResult, ctx)) throw new Response("Not found", { status: 404 });

	const includeHidden = canModerateForum(user, scopeResult, ctx);
	const posts = await listPostsForThread(db, threadId, includeHidden);
	return {
		thread,
		posts: posts.map((p) => ({ ...p, bodyHtml: renderForumMarkdown(p.bodyMd) })),
		canPost: canPostForum(user, scopeResult, ctx),
		canReport: canReportForum(user, scopeResult, ctx),
		canModerate: canModerateForum(user, scopeResult, ctx),
	};
}

export default function SiteThreadPage({ loaderData }: Route.ComponentProps) {
	const { thread, posts, canReport, canModerate } = loaderData;
	return (
		<main className="mx-auto max-w-3xl px-4 py-16">
			<h1 className="text-2xl font-semibold">{thread.title}</h1>
			{thread.locked && <p className="text-sm text-amber-700">This thread is locked.</p>}
			{canModerate && (
				<p className="mt-2 text-sm">
					<a href="/dashboard/forum-moderation" className="text-indigo-600">
						Moderation queue
					</a>
				</p>
			)}
			<ul className="mt-8 space-y-6">
				{posts.map((p) => (
					<li key={p.id} className="border-b pb-4">
						{p.status === "hidden" && (
							<p className="text-xs text-amber-700">Hidden from members</p>
						)}
						<div
							className="prose prose-sm max-w-none text-gray-800"
							dangerouslySetInnerHTML={{ __html: p.bodyHtml }}
						/>
						<ForumThreadToolbar
							threadId={thread.id}
							postId={p.id}
							canReport={canReport}
							canModerate={canModerate}
						/>
					</li>
				))}
			</ul>
		</main>
	);
}