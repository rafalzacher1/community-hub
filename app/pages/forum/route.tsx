import type { Route } from "./+types/route";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../lib/auth.server";
import { loadGroupAccessContext } from "../../lib/groups/access.server";
import {
	canReadForum,
	isForumEnabledForScope,
} from "../../lib/forum/access.server";
import { listThreads } from "../../lib/forum/threads.server";

const SITE_SCOPE = { kind: "site" as const };

export function meta() {
	return [{ title: "Community forum" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	if (!(await isForumEnabledForScope(db, SITE_SCOPE))) {
		throw new Response("Forum is not available", { status: 404 });
	}
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const ctx = await loadGroupAccessContext(db, session?.dbUser.id ?? null);
	const user = session?.permissionUser ?? null;
	if (!canReadForum(user, SITE_SCOPE, ctx)) throw new Response("Not found", { status: 404 });
	const threads = await listThreads(db, { groupId: null });
	return { threads, isLoggedIn: Boolean(session) };
}

export default function SiteForumPage({ loaderData }: Route.ComponentProps) {
	return (
		<main className="mx-auto max-w-3xl px-4 py-16">
			<h1 className="text-2xl font-semibold">Site forum</h1>
			<ul className="mt-6 divide-y">
				{loaderData.threads.map((t) => (
					<li key={t.id} className="py-3">
						<a className="text-indigo-600" href={`/forum/threads/${t.id}`}>
							{t.pinned ? "📌 " : ""}
							{t.title}
						</a>
						{t.locked && <span className="ml-2 text-xs text-gray-500">Locked</span>}
					</li>
				))}
			</ul>
			{loaderData.threads.length === 0 && (
				<p className="mt-4 text-sm text-gray-600">No threads yet.</p>
			)}
		</main>
	);
}