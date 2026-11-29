import { Form, useNavigation } from "react-router";

export type SiteAdminListRow = {
	id: number;
	email: string;
	firstName: string | null;
	lastName: string | null;
};

type SiteAdminsPageProps = {
	admins: SiteAdminListRow[];
	candidates: SiteAdminListRow[];
	q: string;
};

function AdminRow({
	admin,
	canDemote,
}: {
	admin: SiteAdminListRow;
	canDemote: boolean;
}) {
	return (
		<tr key={admin.id}>
			<td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-0">
				{admin.email}
			</td>
			<td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
				{[admin.firstName, admin.lastName].filter(Boolean).join(" ") || "—"}
			</td>
			<td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-0">
				<Form method="post">
					<input type="hidden" name="memberId" value={admin.id} />
					<input type="hidden" name="intent" value="demote" />
					<button
						type="submit"
						disabled={!canDemote}
						className="text-indigo-600 hover:text-indigo-900 disabled:cursor-not-allowed disabled:text-gray-400"
					>
						Demote
					</button>
				</Form>
			</td>
		</tr>
	);
}

export default function SiteAdminsPage({ admins, candidates, q }: SiteAdminsPageProps) {
	const navigation = useNavigation();
	const busy = navigation.state !== "idle";
	const canDemote = admins.length > 1;

	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<h1 className="text-2xl font-semibold text-gray-900">Site admins</h1>
			<p className="mt-2 text-sm text-gray-600">
				Promote members to site admin or demote admins. At least one site admin must remain.
			</p>

			<section className="mt-8">
				<h2 className="text-lg font-medium text-gray-900">Current site admins</h2>
				<div className="mt-4 overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-300">
						<thead>
							<tr>
								<th className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-0">
									Email
								</th>
								<th className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
									Name
								</th>
								<th className="relative py-3.5 pl-3 pr-4 sm:pr-0">
									<span className="sr-only">Actions</span>
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{admins.map((admin) => (
								<AdminRow key={admin.id} admin={admin} canDemote={canDemote} />
							))}
						</tbody>
					</table>
				</div>
			</section>

			<section className="mt-10">
				<h2 className="text-lg font-medium text-gray-900">Promote a member</h2>
				<Form method="get" className="mt-3 flex gap-2">
					<input
						name="q"
						defaultValue={q}
						placeholder="Search by email or name"
						className="block w-full max-w-md rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 sm:text-sm"
					/>
					<button
						type="submit"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
					>
						Search
					</button>
				</Form>
				{candidates.length > 0 && (
					<ul className="mt-4 divide-y divide-gray-200 rounded-md border border-gray-200">
						{candidates.map((m) => (
							<li
								key={m.id}
								className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
							>
								<span>
									{m.email}{" "}
									<span className="text-gray-500">
										{[m.firstName, m.lastName].filter(Boolean).join(" ")}
									</span>
								</span>
								<Form method="post">
									<input type="hidden" name="memberId" value={m.id} />
									<input type="hidden" name="intent" value="promote" />
									<button
										type="submit"
										disabled={busy}
										className="text-indigo-600 hover:text-indigo-900 font-medium"
									>
										Promote
									</button>
								</Form>
							</li>
						))}
					</ul>
				)}
			</section>
		</main>
	);
}