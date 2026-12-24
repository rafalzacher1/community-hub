import { Form, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/route";
import {
	requireMembersAreaDashboard,
	type DbSessionContext,
} from "../../../lib/auth.server";
import { buildOrigin } from "../../../lib/request-origin.server";
import {
	loadPrimaryMembershipForMember,
	renewOwnFreeMembership,
} from "../../../lib/membership/member-view.server";
import { startMembershipRenewalCheckout } from "../../../lib/payments/checkout.server";
import Button from "../../../components/ui/Button";

export function meta() {
	return [{ title: "My membership" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"renew_membership_consents",
	);
	const membership = await loadPrimaryMembershipForMember(
		context.cloudflare.env.DB,
		dbUser.id,
	);
	return { membership };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"renew_membership_consents",
	);
	if (request.method !== "POST") {
		return { ok: false, error: "Method not allowed" };
	}
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	if (intent !== "renew") {
		return { ok: false, error: "Unknown action." };
	}
	const membershipId = Number(form.get("membershipId"));
	if (!Number.isInteger(membershipId)) {
		return { ok: false, error: "Invalid membership." };
	}
	const db = context.cloudflare.env.DB;
	const result = await renewOwnFreeMembership(db, dbUser.id, membershipId);
	if (!result.ok && "code" in result && result.code === "requires_checkout") {
		const origin = buildOrigin(request);
		const checkout = await startMembershipRenewalCheckout(db, context.cloudflare.env, {
			memberId: dbUser.id,
			membershipId,
			email: dbUser.email,
			successUrl: `${origin}/dashboard/membership?paid=1`,
			cancelUrl: `${origin}/dashboard/membership?cancelled=1`,
		});
		if (!checkout.ok) return { ok: false, error: checkout.error };
		if (checkout.free) {
			const again = await renewOwnFreeMembership(db, dbUser.id, membershipId);
			if (!again.ok) return { ok: false, error: again.error };
			return { ok: true, message: "Membership renewed." };
		}
		return { ok: true, checkoutUrl: checkout.checkoutUrl };
	}
	if (!result.ok) {
		return { ok: false, error: result.error };
	}
	return { ok: true, message: "Membership renewed." };
}

function formatIso(iso: string | null): string {
	if (!iso) return "—";
	try {
		return new Date(iso).toLocaleString("en-GB", { timeZone: "UTC" }) + " UTC";
	} catch {
		return iso;
	}
}

export default function MyMembershipPage({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<typeof action>();
	const navigation = useNavigation();
	const renewing =
		navigation.state !== "idle" &&
		navigation.formData?.get("intent") === "renew";
	const { membership } = loaderData;

	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-10 lg:mx-0 lg:max-w-none">
				<div>
					<h2 className="text-base font-semibold leading-7 text-gray-900">
						My membership
					</h2>
					<p className="mt-1 text-sm leading-6 text-gray-500">
						Current plan, renewal dates, and status history.
					</p>
				</div>

				{actionData?.error && (
					<p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
						{actionData.error}
					</p>
				)}
				{actionData?.ok && actionData.message && (
					<p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
						{actionData.message}
					</p>
				)}
				{actionData?.ok && "checkoutUrl" in actionData && actionData.checkoutUrl ? (
					<p className="text-sm">
						<a className="text-indigo-600 font-medium" href={actionData.checkoutUrl}>
							Continue to secure checkout →
						</a>
					</p>
				) : null}

				{!membership ? (
					<p className="text-sm text-gray-600">You do not have an active membership record.</p>
				) : (
					<>
						<dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div>
								<dt className="text-sm font-medium text-gray-500">Type</dt>
								<dd className="mt-1 text-sm text-gray-900">{membership.typeName}</dd>
							</div>
							<div>
								<dt className="text-sm font-medium text-gray-500">Status</dt>
								<dd className="mt-1 text-sm capitalize text-gray-900">{membership.status}</dd>
							</div>
							<div>
								<dt className="text-sm font-medium text-gray-500">Joined</dt>
								<dd className="mt-1 text-sm text-gray-900">{formatIso(membership.joinedAt)}</dd>
							</div>
							<div>
								<dt className="text-sm font-medium text-gray-500">Current period start</dt>
								<dd className="mt-1 text-sm text-gray-900">
									{formatIso(membership.currentPeriodStart)}
								</dd>
							</div>
							<div>
								<dt className="text-sm font-medium text-gray-500">Expires</dt>
								<dd className="mt-1 text-sm text-gray-900">{formatIso(membership.expiresAt)}</dd>
							</div>
							<div>
								<dt className="text-sm font-medium text-gray-500">Price</dt>
								<dd className="mt-1 text-sm text-gray-900">
									{membership.isFree
										? "Free"
										: `${(membership.priceMinor ?? 0) / 100} ${membership.currency}`}
								</dd>
							</div>
						</dl>

						<div>
							{membership.canSelfRenew ? (
								<Form method="post">
									<input type="hidden" name="intent" value="renew" />
									<input
										type="hidden"
										name="membershipId"
										value={membership.membershipId}
									/>
									<Button type="submit" disabled={renewing}>
										{renewing ? "Renewing…" : "Renew membership"}
									</Button>
								</Form>
							) : (
								<p className="text-sm text-gray-600">
									Renewal is not available in your current status.
								</p>
							)}
						</div>

						<div>
							<h3 className="text-sm font-semibold text-gray-900">Status history</h3>
							<ul className="mt-3 divide-y divide-gray-100 border border-gray-200 rounded-md">
								{membership.history.length === 0 ? (
									<li className="px-3 py-2 text-sm text-gray-500">No history yet.</li>
								) : (
									membership.history.map((h, i) => (
										<li key={`${h.at}-${i}`} className="px-3 py-2 text-sm text-gray-700">
											<span className="font-medium">{h.toStatus}</span>
											{h.fromStatus ? ` (from ${h.fromStatus})` : ""} — {h.reason} ·{" "}
											{formatIso(h.at)}
										</li>
									))
								)}
							</ul>
						</div>
					</>
				)}
			</div>
		</main>
	);
}