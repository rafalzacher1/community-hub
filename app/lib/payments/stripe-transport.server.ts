import { assertStripeKeysAllowed } from "./pricing.server";

export type CheckoutLineItem = {
	description: string;
	amountMinor: number;
	currency: string;
	quantity?: number;
};

export type CreateCheckoutSessionInput = {
	paymentId: number;
	successUrl: string;
	cancelUrl: string;
	customerEmail: string;
	lineItems: CheckoutLineItem[];
	metadata: Record<string, string>;
};

export type CheckoutSessionResult =
	| { ok: true; sessionId: string; url: string }
	| { ok: false; error: string };

export interface StripeCheckoutTransport {
	createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CheckoutSessionResult>;
}

/** Deterministic local/CI transport — no network, no secrets. */
export const sandboxStripeCheckoutTransport: StripeCheckoutTransport = {
	async createCheckoutSession(input) {
		const sessionId = `cs_test_sandbox_${input.paymentId}`;
		const url = `${input.successUrl}${input.successUrl.includes("?") ? "&" : "?"}sandbox_session=${encodeURIComponent(sessionId)}`;
		return { ok: true, sessionId, url };
	},
};

function encodeForm(body: Record<string, string>): string {
	return Object.entries(body)
		.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
		.join("&");
}

/** Stripe HTTP API (test secret keys only). */
export function stripeHttpCheckoutTransport(secretKey: string): StripeCheckoutTransport {
	return {
		async createCheckoutSession(input) {
			const gate = assertStripeKeysAllowed({ STRIPE_SECRET_KEY: secretKey });
			if (!gate.ok) return gate;
			if (!secretKey.startsWith("sk_test_")) {
				return { ok: false, error: "Stripe HTTP transport requires a test secret key." };
			}
			const item = input.lineItems[0];
			if (!item) return { ok: false, error: "Line item required." };
			const fields: Record<string, string> = {
				mode: "payment",
				success_url: input.successUrl,
				cancel_url: input.cancelUrl,
				customer_email: input.customerEmail,
				"line_items[0][price_data][currency]": item.currency.toLowerCase(),
				"line_items[0][price_data][unit_amount]": String(item.amountMinor),
				"line_items[0][price_data][product_data][name]": item.description,
				"line_items[0][quantity]": String(item.quantity ?? 1),
				"metadata[payment_id]": String(input.paymentId),
			};
			for (const [k, v] of Object.entries(input.metadata)) {
				fields[`metadata[${k}]`] = v;
			}
			const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${secretKey}`,
					"Content-Type": "application/x-www-form-urlencoded",
				},
				body: encodeForm(fields),
			});
			const json = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
			if (!res.ok) {
				return { ok: false, error: json.error?.message ?? res.statusText };
			}
			if (!json.id || !json.url) return { ok: false, error: "Invalid Stripe response." };
			return { ok: true, sessionId: json.id, url: json.url };
		},
	};
}

export type StripeEnv = {
	STRIPE_SECRET_KEY?: string;
	STRIPE_PUBLISHABLE_KEY?: string;
	STRIPE_WEBHOOK_SECRET?: string;
	STRIPE_ALLOW_LIVE?: string;
	STRIPE_TRANSPORT?: string;
};

export function readStripeEnv(env: unknown): StripeEnv {
	if (!env || typeof env !== "object") return {};
	return env as StripeEnv;
}

let transportOverride: StripeCheckoutTransport | null = null;

export function setStripeCheckoutTransportForTests(t: StripeCheckoutTransport | null): void {
	transportOverride = t;
}

export function resolveStripeCheckoutTransport(env: unknown): StripeCheckoutTransport {
	if (transportOverride) return transportOverride;
	const cfg = readStripeEnv(env);
	if (cfg.STRIPE_TRANSPORT === "sandbox" || !cfg.STRIPE_SECRET_KEY) {
		return sandboxStripeCheckoutTransport;
	}
	const gate = assertStripeKeysAllowed(cfg);
	if (!gate.ok) throw new Error(gate.error);
	return stripeHttpCheckoutTransport(cfg.STRIPE_SECRET_KEY);
}