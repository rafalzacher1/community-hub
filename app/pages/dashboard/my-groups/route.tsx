import { Link } from "react-router";
import type { Route } from "./+types/route";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { canManageGroupSlug } from "../../../lib/groups/manage.server";
import { listMyGroups } from "../../../lib/groups/membership.server";

export function meta() {
	return [{ title: "My groups" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const groups = await listMyGroups(db, dbUser.id);
	const manageSlugs: Record<string, boolean> = {};
	for (const { group, membership } of groups) {
		if (membership.role === "admin" || dbUser.siteRole === "site_admin") {
			manageSlugs[group.slug] = await canManageGroupSlug(db, dbUser.id, group.slug);
		}
	}
	return { groups, manageSlugs };
}

export default function MyGroupsPage({ loaderData }: Route.ComponentProps) {
	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-6">
				<h2 className="text-base font-semibold text-gray-900">My groups</h2>
				<ul className="divide-y rounded-md border">
					{loaderData.groups.length === 0 ? (
						<li className="px-3 py-4 text-sm text-gray-500">
							You are not in any groups.{" "}
							<Link to="/groups" className="text-indigo-600">
								Browse groups
							</Link>
						</li>
					) : (
						loaderData.groups.map(({ group, membership }) => (
							<li key={group.id} className="px-3 py-3 text-sm">
								<Link to={`/groups/${group.slug}`} className="font-medium text-indigo-600">
									{group.name}
								</Link>
								<span className="ml-2 text-gray-500">
									{membership.role} · {membership.status}
								</span>
								{loaderData.manageSlugs[group.slug] ? (
									<Link
										to={`/dashboard/groups/${group.slug}/manage`}
										className="ml-2 text-indigo-600"
									>
										Manage
									</Link>
								) : null}
							</li>
						))
					)}
				</ul>
			</div>
		</main>
	);
}