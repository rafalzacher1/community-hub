import type { Route } from "./+types/route";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { listRenewalReminderSendLog } from "../../../lib/mail/reminder-templates.server";

export function meta() {
	return [{ title: "Renewal reminder send log" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "create_campaign");
	const entries = await listRenewalReminderSendLog(context.cloudflare.env.DB, 200);
	return { entries };
}

export default function RenewalReminderLogPage({ loaderData }: Route.ComponentProps) {
	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-5xl space-y-8 lg:mx-0 lg:max-w-none">
				<div>
					<h2 className="text-base font-semibold leading-7 text-gray-900">
						Renewal reminder send log
					</h2>
					<p className="mt-1 text-sm leading-6 text-gray-500">
						One row per reminder rule per membership period (deduped).
					</p>
				</div>
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-200 text-sm">
						<thead>
							<tr>
								<th className="px-3 py-2 text-left font-semibold text-gray-900">Sent</th>
								<th className="px-3 py-2 text-left font-semibold text-gray-900">Rule</th>
								<th className="px-3 py-2 text-left font-semibold text-gray-900">Period</th>
								<th className="px-3 py-2 text-left font-semibold text-gray-900">Member</th>
								<th className="px-3 py-2 text-left font-semibold text-gray-900">Subject</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-100">
							{loaderData.entries.length === 0 ? (
								<tr>
									<td colSpan={5} className="px-3 py-4 text-gray-500">
										No reminders sent yet.
									</td>
								</tr>
							) : (
								loaderData.entries.map((e) => (
									<tr key={e.id}>
										<td className="whitespace-nowrap px-3 py-2 text-gray-700">{e.sentAt}</td>
										<td className="px-3 py-2 text-gray-700">{e.ruleKey}</td>
										<td className="px-3 py-2 text-gray-700">{e.periodKey}</td>
										<td className="px-3 py-2 text-gray-700">{e.memberEmail}</td>
										<td className="px-3 py-2 text-gray-700">{e.subject ?? "—"}</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>
			</div>
		</main>
	);
}