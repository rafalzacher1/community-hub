import type { Route } from "./+types/webhooks.stripe";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse, jsonError } from "../lib/api";
import { allowPublicContent } from "../lib/auth.server";
import { processStripeWebhook } from "../lib/payments/stripe-webhook.server";

export async function action({ context, request }: Route.ActionArgs) {
	allowPublicContent("view_public");
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const payload = await request.text();
	const signature = request.headers.get("stripe-signature");
	const result = await processStripeWebhook(
		context.cloudflare.env.DB,
		payload,
		context.cloudflare.env,
		{ signatureHeader: signature },
	);
	if (!result.ok) return jsonError(result.error, result.status);
	return jsonResponse({ received: true, duplicate: result.duplicate ?? false });
}

export async function loader() {
	return jsonError("Method not allowed", 405);
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;