import type { Route } from "./+types/webhooks.resend";
import { jsonError, jsonResponse } from "../lib/api";
import {
	processResendWebhook,
	readResendWebhookSecret,
	verifySvixWebhook,
} from "../lib/comms/resend-webhook.server";

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const payload = await request.text();
	const svixId = request.headers.get("svix-id") ?? "";
	const svixTimestamp = request.headers.get("svix-timestamp") ?? "";
	const svixSignature = request.headers.get("svix-signature") ?? "";
	const secret = readResendWebhookSecret(context.cloudflare.env);
	if (secret) {
		if (!svixId || !svixTimestamp || !svixSignature) {
			return jsonError("Missing webhook signature headers", 401);
		}
		const valid = await verifySvixWebhook(
			payload,
			{ id: svixId, timestamp: svixTimestamp, signature: svixSignature },
			secret,
		);
		if (!valid) return jsonError("Invalid signature", 401);
	}
	const eventId = svixId || `body-${await hashPayload(payload)}`;
	const result = await processResendWebhook(context.cloudflare.env.DB, payload, {
		eventId,
		env: context.cloudflare.env,
	});
	if (!result.ok) return jsonError(result.error, result.status);
	return jsonResponse({ received: true, duplicate: result.duplicate ?? false });
}

async function hashPayload(payload: string): Promise<string> {
	const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
	const bytes = new Uint8Array(buf);
	let s = "";
	for (const b of bytes) s += b.toString(16).padStart(2, "0");
	return s.slice(0, 32);
}

export async function loader() {
	return jsonError("Method not allowed", 405);
}