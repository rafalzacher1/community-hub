import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/$paymentId";
import { requireCanSession, type DbSessionContext } from "../../../lib/auth.server";
import { getPaymentById } from "../../../lib/payments/payments.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const paymentId = Number(params.paymentId);
	if (!Number.isInteger(paymentId)) throw new Response("Not found", { status: 404 });
	const payment = await getPaymentById(db, paymentId);
	if (!payment) throw new Response("Not found", { status: 404 });

	const { dbUser, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_receipts",
	);
	if (
		payment.memberId !== dbUser.id &&
		permissionUser.site_role !== "site_admin"
	) {
		throw new Response("Forbidden", { status: 403 });
	}
	return { payment };
}

export default function PaymentReceiptPage() {
	const { payment } = useLoaderData<typeof loader>();
	let receipt: Record<string, unknown> = {};
	if (payment.receiptJson) {
		try {
			receipt = JSON.parse(payment.receiptJson) as Record<string, unknown>;
		} catch {
			receipt = {};
		}
	}
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-lg space-y-4">
				<h1 className="text-2xl font-semibold text-gray-900">Payment receipt</h1>
				<dl className="text-sm space-y-2">
					<div>
						<dt className="text-gray-500">Reference</dt>
						<dd>#{payment.id}</dd>
					</div>
					<div>
						<dt className="text-gray-500">Amount</dt>
						<dd>
							{(payment.amountMinor / 100).toFixed(2)} {payment.currency}
						</dd>
					</div>
					<div>
						<dt className="text-gray-500">Status</dt>
						<dd className="capitalize">{payment.status}</dd>
					</div>
					<div>
						<dt className="text-gray-500">Purpose</dt>
						<dd>{payment.purpose ?? "—"}</dd>
					</div>
				</dl>
				{Object.keys(receipt).length > 0 ? (
					<pre className="rounded bg-gray-50 p-3 text-xs overflow-auto">
						{JSON.stringify(receipt, null, 2)}
					</pre>
				) : null}
				<Link to="/dashboard/membership" className="text-sm text-indigo-600">
					← Back
				</Link>
			</div>
		</main>
	);
}