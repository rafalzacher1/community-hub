import { Form, useNavigation } from "react-router";

export type PendingRow = {
	membershipId: number;
	memberId: number;
	email: string;
	firstName: string | null;
	lastName: string | null;
	typeName: string;
	joinedAt: string | null;
};

export default function ApprovalsPage({ pending }: { pending: PendingRow[] }) {
	const navigation = useNavigation();
	const busy = navigation.state !== "idle";

	return (
		<main className="px-4 py-16 sm:px-6 lg:py-20">
			<h1 className="text-2xl font-semibold text-gray-900">Membership approvals</h1>
			<p className="mt-2 text-sm text-gray-600">
				Approve or reject verified members waiting for membership activation.
			</p>
			{pending.length === 0 ? (
				<p className="mt-8 text-gray-500">No pending applications.</p>
			) : (
				<ul className="mt-8 divide-y divide-gray-200 rounded-md border border-gray-200">
					{pending.map((row) => (
						<li
							key={row.membershipId}
							className="flex flex-col gap-3 px-4 py-4 text-sm sm:flex-row sm:items-center sm:justify-between"
						>
							<div>
								<p className="font-medium text-gray-900">{row.email}</p>
								<p className="text-gray-500">
									{[row.firstName, row.lastName].filter(Boolean).join(" ") || "—"} ·{" "}
									{row.typeName}
								</p>
							</div>
							<div className="flex gap-2">
								<Form method="post">
									<input type="hidden" name="membershipId" value={row.membershipId} />
									<input type="hidden" name="intent" value="approve" />
									<button
										type="submit"
										disabled={busy}
										className="rounded-md bg-indigo-600 px-3 py-1.5 text-white font-medium"
									>
										Approve
									</button>
								</Form>
								<Form method="post">
									<input type="hidden" name="membershipId" value={row.membershipId} />
									<input type="hidden" name="intent" value="reject" />
									<button
										type="submit"
										disabled={busy}
										className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-700"
									>
										Reject
									</button>
								</Form>
							</div>
						</li>
					))}
				</ul>
			)}
		</main>
	);
}