import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/route";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { listMarketingCampaigns } from "../../../lib/comms/campaigns.server";
import { listSegments } from "../../../lib/comms/segments.server";

export function meta() {
	return [{ title: "Email campaigns" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireMembersAreaDashboard(request, context as DbSessionContext, "create_campaign");
	const db = context.cloudflare.env.DB;
	const [items, segments] = await Promise.all([
		listMarketingCampaigns(db),
		listSegments(db),
	]);
	return { items, segments };
}

export default function DashboardCampaignsPage() {
	const { items } = useLoaderData<typeof loader>();
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-4xl space-y-8 lg:mx-0">
				<div className="flex items-center justify-between gap-4">
					<h1 className="text-2xl font-semibold text-gray-900">Email campaigns</h1>
					<Link
						to="/dashboard/campaigns/new"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
					>
						New campaign
					</Link>
				</div>
				<ul className="divide-y divide-gray-200 rounded-lg border border-gray-200">
					{items.length === 0 ? (
						<li className="p-4 text-sm text-gray-500">No marketing campaigns yet.</li>
					) : (
						items.map((c) => (
							<li key={c.id} className="flex items-center justify-between gap-4 p-4">
								<div>
									<p className="font-medium text-gray-900">{c.subject}</p>
									<p className="text-sm text-gray-500">
										Status: {c.status}
										{c.scheduledAt ? ` · scheduled ${c.scheduledAt}` : ""}
									</p>
								</div>
								<Link
									to={`/dashboard/campaigns/${c.id}`}
									className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
								>
									Open
								</Link>
							</li>
						))
					)}
				</ul>
			</div>
		</main>
	);
}