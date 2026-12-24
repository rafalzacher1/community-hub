import { Form, Link, useLoaderData, useSearchParams } from "react-router";
import type { Route } from "./+types/route";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { listSegments } from "../../../lib/comms/segments.server";
import { searchAdminDirectory, type AdminDirectoryQuery } from "../../../lib/members/admin-directory.server";

export function meta() {
	return [{ title: "Admin members" }];
}

function queryFromRequest(url: URL): AdminDirectoryQuery {
	const p = url.searchParams;
	return {
		q: p.get("q") ?? undefined,
		membershipStatus: p.get("membershipStatus") ?? undefined,
		segmentId: p.has("segmentId") ? Number(p.get("segmentId")) : undefined,
		lapsedOnly: p.get("lapsedOnly") === "1",
		expiringWithinDays: p.has("expiringWithinDays")
			? Number(p.get("expiringWithinDays"))
			: undefined,
		sort: (p.get("sort") as AdminDirectoryQuery["sort"]) ?? "name",
		page: p.has("page") ? Number(p.get("page")) : 1,
		pageSize: 25,
	};
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "view_admin_directory");
	const db = context.cloudflare.env.DB;
	const url = new URL(request.url);
	const [directory, segments] = await Promise.all([
		searchAdminDirectory(db, queryFromRequest(url)),
		listSegments(db),
	]);
	return { directory, segments, query: queryFromRequest(url) };
}

export default function AdminMembersPage() {
	const { directory, segments, query } = useLoaderData<typeof loader>();
	const [searchParams] = useSearchParams();
	const page = directory.page;
	const totalPages = Math.max(1, Math.ceil(directory.total / directory.pageSize));

	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-5xl space-y-6">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h1 className="text-2xl font-semibold text-gray-900">Admin member directory</h1>
					<div className="flex gap-3 text-sm">
						<Link to="/dashboard/members/import" className="text-indigo-600 hover:text-indigo-500">
							Import CSV
						</Link>
						<a
							href={`/dashboard/members/export?${searchParams.toString()}`}
							className="text-indigo-600 hover:text-indigo-500"
						>
							Export CSV
						</a>
					</div>
				</div>
				<Form method="get" className="grid gap-3 rounded-lg border border-gray-200 p-4 sm:grid-cols-2">
					<input
						name="q"
						defaultValue={query.q ?? ""}
						placeholder="Search name or email"
						className="rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
					<select
						name="membershipStatus"
						defaultValue={query.membershipStatus ?? ""}
						className="rounded-md border border-gray-300 px-3 py-2 text-sm"
					>
						<option value="">Any status</option>
						<option value="active">Active</option>
						<option value="pending">Pending</option>
						<option value="lapsed">Lapsed</option>
						<option value="suspended">Suspended</option>
					</select>
					<select
						name="segmentId"
						defaultValue={query.segmentId ?? ""}
						className="rounded-md border border-gray-300 px-3 py-2 text-sm"
					>
						<option value="">No segment filter</option>
						{segments.map((s) => (
							<option key={s.id} value={s.id}>
								{s.name}
							</option>
						))}
					</select>
					<input
						name="expiringWithinDays"
						type="number"
						min={0}
						placeholder="Expiring within days"
						defaultValue={query.expiringWithinDays ?? ""}
						className="rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
					<label className="flex items-center gap-2 text-sm">
						<input type="checkbox" name="lapsedOnly" value="1" defaultChecked={query.lapsedOnly} />
						Lapsed only
					</label>
					<button
						type="submit"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
					>
						Apply filters
					</button>
				</Form>
				<p className="text-sm text-gray-600">
					{directory.total} members · page {page} of {totalPages}
				</p>
				<table className="min-w-full text-sm">
					<thead>
						<tr className="border-b text-left text-gray-500">
							<th className="py-2">Name</th>
							<th className="py-2">Email</th>
							<th className="py-2">Membership</th>
							<th className="py-2">Expires</th>
						</tr>
					</thead>
					<tbody>
						{directory.items.map((m) => (
							<tr key={m.id} className="border-b border-gray-100">
								<td className="py-2">
									<Link className="text-indigo-600" to={`/dashboard/members/${m.id}`}>
										{[m.firstName, m.lastName].filter(Boolean).join(" ") || `#${m.id}`}
									</Link>
								</td>
								<td className="py-2">{m.email}</td>
								<td className="py-2">
									{m.membershipTypeName ?? "—"} ({m.membershipStatus ?? "none"})
								</td>
								<td className="py-2">{m.expiresAt ?? "—"}</td>
							</tr>
						))}
					</tbody>
				</table>
				<div className="flex gap-2">
					{page > 1 ? (
						<Link
							className="text-sm text-indigo-600"
							to={`?${new URLSearchParams({ ...Object.fromEntries(searchParams), page: String(page - 1) }).toString()}`}
						>
							Previous
						</Link>
					) : null}
					{page < totalPages ? (
						<Link
							className="text-sm text-indigo-600"
							to={`?${new URLSearchParams({ ...Object.fromEntries(searchParams), page: String(page + 1) }).toString()}`}
						>
							Next
						</Link>
					) : null}
				</div>
			</div>
		</main>
	);
}