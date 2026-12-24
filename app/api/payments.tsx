import type { Route } from "./+types/payments";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { readAuditEnv } from "../lib/audit.server";
import {
	assertCsrf,
	requireCanAdmin,
	requireCanSession,
	type DbSessionContext,
} from "../lib/auth.server";
import { listPaymentsForAdmin, listPaymentsForMember } from "../lib/payments/payments.server";
import { recordPaymentRefund } from "../lib/payments/refunds.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const url = new URL(request.url);
	if (url.searchParams.get("scope") === "admin") {
		await requireCanAdmin(request, context as DbSessionContext);
		const items = await listPaymentsForAdmin(db);
		return jsonResponse({ items });
	}
	const { dbUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_receipts",
	);
	const items = await listPaymentsForMember(db, dbUser.id);
	return jsonResponse({ items });
}

type RefundBody = {
	action: "refund";
	paymentId: number;
	amountMinor: number;
	reason: string;
	lapseMembership?: boolean;
	cancelRegistration?: boolean;
};

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser } = await requireCanAdmin(request, context as DbSessionContext);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);
	let body: RefundBody;
	try {
		body = (await request.json()) as RefundBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	if (body.action !== "refund") return jsonError("Unknown action", 400);
	const result = await recordPaymentRefund(db, {
		paymentId: Number(body.paymentId),
		amountMinor: Number(body.amountMinor),
		reason: String(body.reason ?? "").trim() || "Refund",
		lapseMembership: body.lapseMembership === true,
		cancelRegistration: body.cancelRegistration === true,
		actorId: dbUser.id,
	}, env);
	if (!result.ok) return jsonError(result.error, 400);
	return jsonResponse({ ok: true });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;