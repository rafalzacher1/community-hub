import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/route";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { listDirectoryMembers } from "../../../lib/services/profile.server";

export function meta() {
	return [{ title: "Member directory" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { permissionUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"view_member_directory",
	);
	const db = context.cloudflare.env.DB;
	const members = await listDirectoryMembers(db, permissionUser, false);
	return { members };
}

export default function MemberDirectoryPage() {
	const { members } = useLoaderData<typeof loader>();
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-6">
				<h2 className="text-base font-semibold text-gray-900">Member directory</h2>
				<ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
					{members.map((m) => (
						<li key={m.id} className="flex items-center gap-4 px-4 py-3">
							{m.photoUrl ? (
								<img src={m.photoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
							) : (
								<div className="h-10 w-10 rounded-full bg-gray-100" />
							)}
							<div className="min-w-0 flex-1">
								<Link
									className="font-medium text-indigo-600 hover:text-indigo-500"
									to={`/dashboard/users/${m.id}`}
								>
									{[m.firstName, m.lastName].filter(Boolean).join(" ") || `Member #${m.id}`}
								</Link>
							</div>
						</li>
					))}
				</ul>
			</div>
		</main>
	);
}