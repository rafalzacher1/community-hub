import type { Route } from "./+types/$threadId";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../../../../lib/auth.server";
import { loadGroupAccessContext } from "../../../../../lib/groups/access.server";
import { getGroupBySlug } from "../../../../../lib/groups/groups.server";
import {
	canModerateForum,
	canPostForum,
	canReadForum,
	canReportForum,
	isForumEnabledForScope,
} from "../../../../../lib/forum/access.server";
import ForumThreadToolbar from "../../../../../components/forum/ForumThreadToolbar";
import { forumScopeForGroup } from "../../../../../lib/forum/scope.server";
import { renderForumMarkdown } from "../../../../../lib/forum/sanitize.server";
import { getThreadById, listPostsForThread } from "../../../../../lib/forum/threads.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, params.slug);
	if (!group) throw new Response("Not found", { status: 404 });
	const scope = forumScopeForGroup(group);
	if (!(await isForumEnabledForScope(db, scope))) throw new Response("Not found", { status: 404 });

	const threadId = Number(params.threadId);
	const thread = await getThreadById(db, threadId);
	if (!thread || thread.groupId !== group.id) throw new Response("Not found", { status: 404 });

	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadGroupAccessContext(db, session?.dbUser.id ?? null);
	const user = session?.permissionUser ?? null;
	if (!canReadForum(user, scope, ctx)) throw new Response("Not found", { status: 404 });

	const includeHidden = canModerateForum(user, scope, ctx);
	const posts = await listPostsForThread(db, threadId, includeHidden);
	return {
		group,
		thread,
		posts: posts.map((p) => ({ ...p, bodyHtml: renderForumMarkdown(p.bodyMd) })),
		canPost: canPostForum(user, scope, ctx),
		canReport: canReportForum(user, scope, ctx),
		canModerate: canModerateForum(user, scope, ctx),
	};
}

export default function GroupThreadPage({ loaderData }: Route.ComponentProps) {
	const { group, thread, posts, canReport, canModerate } = loaderData;
	return (
		<main className="mx-auto max-w-3xl px-4 py-16">
			<p className="text-sm text-gray-500">
				<a href={`/groups/${group.slug}/forum`}>{group.name} forum</a>
			</p>
			<h1 className="mt-2 text-2xl font-semibold">{thread.title}</h1>
			{canModerate && (
				<p className="mt-2 text-sm">
					<a
						href={`/dashboard/forum-moderation?scope=${group.id}`}
						className="text-indigo-600"
					>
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