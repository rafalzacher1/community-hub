import { Form, useLoaderData, useActionData } from "react-router";
import type { Route } from "./+types/route";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { readAuditEnv } from "../../../lib/audit.server";
import { listPaymentsForAdmin } from "../../../lib/payments/payments.server";
import { recordPaymentRefund } from "../../../lib/payments/refunds.server";

export function meta() {
	return [{ title: "Payments" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "site_admin_operations");
	const items = await listPaymentsForAdmin(context.cloudflare.env.DB);
	return { items };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	const form = await request.formData();
	const paymentId = Number(form.get("paymentId"));
	const amountMinor = Number(form.get("amountMinor"));
	const reason = String(form.get("reason") ?? "Refund");
	const lapseMembership = form.get("lapseMembership") === "on";
	const cancelRegistration = form.get("cancelRegistration") === "on";
	const result = await recordPaymentRefund(
		context.cloudflare.env.DB,
		{
			paymentId,
			amountMinor,
			reason,
			lapseMembership,
			cancelRegistration,
			actorId: dbUser.id,
		},
		readAuditEnv(context.cloudflare.env),
	);
	if (!result.ok) return { ok: false as const, error: result.error };
	return { ok: true as const };
}

export default function AdminPaymentsPage() {
	const { items } = useLoaderData<typeof loader>();
	const actionData = useActionData<typeof action>();
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-4xl space-y-8">
				<h1 className="text-2xl font-semibold text-gray-900">Payments</h1>
				{actionData && "error" in actionData ? (
					<p className="text-sm text-red-600">{actionData.error}</p>
				) : null}
				{actionData?.ok ? <p className="text-sm text-green-700">Refund recorded.</p> : null}
				<ul className="divide-y divide-gray-200 border border-gray-200 rounded-md text-sm">
					{items.map((p) => (
						<li key={p.id} className="px-4 py-3 space-y-2">
							<div className="flex justify-between gap-4">
								<span>
									#{p.id} — {p.purpose ?? "payment"} — {(p.amountMinor / 100).toFixed(2)}{" "}
									{p.currency} — <strong>{p.status}</strong>
								</span>
								<a className="text-indigo-600" href={`/dashboard/payments/${p.id}`}>
									Receipt
								</a>
							</div>
							{p.status === "succeeded" && p.refundedAmountMinor < p.amountMinor ? (
								<Form method="post" className="flex flex-wrap gap-2 items-end">
									<input type="hidden" name="paymentId" value={p.id} />
									<input type="hidden" name="amountMinor" value={p.amountMinor} />
									<input
										name="reason"
										placeholder="Refund reason"
										className="rounded border px-2 py-1 text-xs"
										required
									/>
									<label className="text-xs flex items-center gap-1">
										<input type="checkbox" name="lapseMembership" /> Lapse membership
									</label>
									<label className="text-xs flex items-center gap-1">
										<input type="checkbox" name="cancelRegistration" /> Cancel ticket
									</label>
									<button
										type="submit"
										className="rounded bg-gray-900 px-2 py-1 text-xs text-white"
									>
										Record refund
									</button>
								</Form>
							) : null}
						</li>
					))}
				</ul>
			</div>
		</main>
	);
}