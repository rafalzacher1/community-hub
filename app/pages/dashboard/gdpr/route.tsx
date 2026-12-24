import { Form, Link, useActionData } from "react-router";
import type { Route } from "./+types/route";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../lib/audit.server";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import {
	approveDeleteRequest,
	listPendingDeleteRequests,
	rejectDataRequest,
} from "../../../lib/gdpr/data-requests.server";
import {
	getRetentionSettings,
	listRetentionCandidates,
	runRetentionPurgeCron,
	upsertRetentionSettings,
} from "../../../lib/gdpr/retention.server";

export function meta() {
	return [{ title: "GDPR & retention" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	const db = context.cloudflare.env.DB;
	const pending = await listPendingDeleteRequests(db);
	const retention = await getRetentionSettings(db);
	const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
	const candidates = dryRun ? await listRetentionCandidates(db, retention) : [];
	void dbUser;
	return { pending, retention, dryRun, candidates };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");

	if (intent === "approve") {
		const requestId = Number(form.get("requestId"));
		const res = await approveDeleteRequest(db, requestId, dbUser.id, {
			r2: context.cloudflare.env.ASSETS,
		});
		if (!res.ok) return { ok: false, error: res.error };
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.GDPR_DELETE_PROCESSED,
				entityType: "data_request",
				entityId: requestId,
				after: { decision: "approved" },
			},
			env,
		);
		return { ok: true, message: "Account deleted and anonymised." };
	}

	if (intent === "reject") {
		const requestId = Number(form.get("requestId"));
		const ok = await rejectDataRequest(db, requestId, dbUser.id);
		if (!ok) return { ok: false, error: "Could not reject request" };
		return { ok: true, message: "Deletion request rejected." };
	}

	if (intent === "retention") {
		const enabled = form.get("enabled") === "on";
		const years = Number(form.get("years") ?? 0);
		await upsertRetentionSettings(db, { enabled, lapsedYears: years });
		return { ok: true, message: "Retention settings saved." };
	}

	if (intent === "retention-purge") {
		const result = await runRetentionPurgeCron(db, { dryRun: false });
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.GDPR_RETENTION_PURGE,
				entityType: "settings",
				entityId: null,
				after: result,
			},
			env,
		);
		return {
			ok: true,
			message: `Retention purge ran (${result.purged} of ${result.candidates} candidates).`,
		};
	}

	return { ok: false, error: "Unknown action" };
}

export default function DashboardGdprRoute({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<typeof action>();
	const { pending, retention, dryRun, candidates } = loaderData;
	return (
		<main className="mx-auto max-w-4xl px-4 py-12">
			<h1 className="text-2xl font-semibold text-gray-900">GDPR & data retention</h1>
			<p className="mt-2 text-sm text-gray-600">
				Process deletion requests and configure lapsed-member retention.{" "}
				<Link className="text-indigo-600" to="/dashboard/site-navigation">
					Public navigation →
				</Link>
			</p>
			{actionData?.message ? (
				<p className="mt-4 text-sm text-green-700" role="status">
					{actionData.message}
				</p>
			) : null}
			{actionData?.error ? (
				<p className="mt-4 text-sm text-red-600" role="alert">
					{actionData.error}
				</p>
			) : null}

			<section className="mt-10">
				<h2 className="text-lg font-medium text-gray-900">Account deletion queue</h2>
				{pending.length === 0 ? (
					<p className="mt-2 text-sm text-gray-500">No pending requests.</p>
				) : (
					<ul className="mt-4 divide-y divide-gray-200 rounded-md border border-gray-200">
						{pending.map((row) => (
							<li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
								<div className="text-sm">
									<p className="font-medium text-gray-900">{row.memberEmail}</p>
									<p className="text-gray-500">
										Requested {new Date(row.requestedAt).toLocaleString()}
									</p>
								</div>
								<div className="flex gap-2">
									<Form method="post">
										<input type="hidden" name="intent" value="approve" />
										<input type="hidden" name="requestId" value={row.id} />
										<button
											type="submit"
											className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-500"
										>
											Approve & delete
										</button>
									</Form>
									<Form method="post">
										<input type="hidden" name="intent" value="reject" />
										<input type="hidden" name="requestId" value={row.id} />
										<button
											type="submit"
											className="rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 ring-1 ring-gray-300"
										>
											Reject
										</button>
									</Form>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>

			<section className="mt-12 border-t border-gray-200 pt-10">
				<h2 className="text-lg font-medium text-gray-900">Lapsed member retention</h2>
				<p className="mt-1 text-sm text-gray-500">
					Default is disabled until you enable purge and set years. Cron uses the same deletion
					routine as manual approvals.
				</p>
				<Form method="post" className="mt-4 space-y-4">
					<input type="hidden" name="intent" value="retention" />
					<label className="flex items-center gap-2 text-sm">
						<input
							type="checkbox"
							name="enabled"
							defaultChecked={retention.enabled}
						/>
						Enable automatic purge of lapsed members
					</label>
					<label className="block text-sm">
						<span className="font-medium">Years lapsed before purge</span>
						<input
							type="number"
							name="years"
							min={0}
							defaultValue={retention.lapsedYears || ""}
							className="mt-1 block w-32 rounded-md border-gray-300 shadow-sm"
						/>
					</label>
					<button
						type="submit"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
					>
						Save retention settings
					</button>
				</Form>
				<div className="mt-6 flex flex-wrap gap-3">
					<Link
						to="?dryRun=1"
						className="rounded-md bg-white px-3 py-2 text-sm font-semibold ring-1 ring-gray-300"
					>
						Dry-run preview
					</Link>
					<Form method="post">
						<input type="hidden" name="intent" value="retention-purge" />
						<button
							type="submit"
							className="rounded-md bg-red-700 px-3 py-2 text-sm font-semibold text-white"
						>
							Run purge now
						</button>
					</Form>
				</div>
				{dryRun ? (
					<div className="mt-4">
						<h3 className="text-sm font-semibold text-gray-900">
							Candidates ({candidates.length})
						</h3>
						<ul className="mt-2 max-h-60 overflow-y-auto text-sm text-gray-700">
							{candidates.map((c) => (
								<li key={c.memberId}>
									{c.email} — lapsed since {c.lapsedSince}
								</li>
							))}
						</ul>
					</div>
				) : null}
			</section>
		</main>
	);
}