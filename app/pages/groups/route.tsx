import { Link } from "react-router";
import type { Route } from "./+types/route";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../../lib/auth.server";
import { canDiscoverGroup, loadGroupAccessContext } from "../../lib/groups/access.server";
import { listAllGroupsForAdmin } from "../../lib/groups/groups.server";

export function meta() {
	return [{ title: "Groups" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const accessCtx = await loadGroupAccessContext(db, session?.dbUser.id ?? null);
	const permUser = session?.permissionUser ?? null;
	const groups = (await listAllGroupsForAdmin(db)).filter(
		(g) => !g.archivedAt && canDiscoverGroup(permUser, g, accessCtx),
	);
	return { groups };
}

export default function GroupsBrowsePage({ loaderData }: Route.ComponentProps) {
	const { groups } = loaderData;
	return (
		<main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
			<h1 className="text-2xl font-semibold text-gray-900">Groups</h1>
			<p className="mt-2 text-sm text-gray-600">
				Committees, sections, and interest groups you can join.
			</p>
			<ul className="mt-8 divide-y divide-gray-200">
				{groups.length === 0 ? (
					<li className="py-4 text-sm text-gray-500">No groups to show.</li>
				) : (
					groups.map((g) => (
						<li key={g.id} className="py-4">
							<Link
								to={`/groups/${g.slug}`}
								className="text-lg font-medium text-indigo-600 hover:text-indigo-500"
							>
								{g.name}
							</Link>
							<p className="text-xs uppercase tracking-wide text-gray-500">
								{g.kind} · {g.joinPolicy.replace("_", " ")}
							</p>
							{g.description ? (
								<p className="mt-1 text-sm text-gray-700">{g.description}</p>
							) : null}
						</li>
					))
				)}
			</ul>
		</main>
	);
}