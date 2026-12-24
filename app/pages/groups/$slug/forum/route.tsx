import type { Route } from "./+types/route";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../../../lib/auth.server";
import { canViewGroupPage, loadGroupAccessContext } from "../../../../lib/groups/access.server";
import { getGroupBySlug } from "../../../../lib/groups/groups.server";
import {
	canReadForum,
	isForumEnabledForScope,
} from "../../../../lib/forum/access.server";
import { forumScopeForGroup } from "../../../../lib/forum/scope.server";
import { listThreads } from "../../../../lib/forum/threads.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, params.slug);
	if (!group) throw new Response("Not found", { status: 404 });
	const scope = forumScopeForGroup(group);
	if (!(await isForumEnabledForScope(db, scope))) throw new Response("Not found", { status: 404 });

	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadGroupAccessContext(db, session?.dbUser.id ?? null);
	const user = session?.permissionUser ?? null;
	if (!canViewGroupPage(user, group, ctx) || !canReadForum(user, scope, ctx)) {
		throw new Response("Not found", { status: 404 });
	}
	const threads = await listThreads(db, { groupId: group.id });
	return { group, threads };
}

export default function GroupForumPage({ loaderData }: Route.ComponentProps) {
	const { group, threads } = loaderData;
	return (
		<main className="mx-auto max-w-3xl px-4 py-16">
			<h1 className="text-2xl font-semibold">{group.name} forum</h1>
			<ul className="mt-6 divide-y">
				{threads.map((t) => (
					<li key={t.id} className="py-3">
						<a
							className="text-indigo-600"
							href={`/groups/${group.slug}/forum/threads/${t.id}`}
						>
							{t.title}
						</a>
					</li>
				))}
			</ul>
		</main>
	);
}