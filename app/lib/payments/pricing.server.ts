export function isFreePrice(priceMinor: number | null | undefined): boolean {
	return priceMinor == null || priceMinor === 0;
}

export function assertStripeKeysAllowed(env: {
	STRIPE_SECRET_KEY?: string;
	STRIPE_PUBLISHABLE_KEY?: string;
	STRIPE_ALLOW_LIVE?: string;
}): { ok: true } | { ok: false; error: string } {
	const allowLive = env.STRIPE_ALLOW_LIVE === "true";
	for (const [label, key] of [
		["STRIPE_SECRET_KEY", env.STRIPE_SECRET_KEY],
		["STRIPE_PUBLISHABLE_KEY", env.STRIPE_PUBLISHABLE_KEY],
	] as const) {
		if (!key) continue;
		if (key.includes("sk_live_") || key.includes("pk_live_")) {
			if (!allowLive) {
				return {
					ok: false,
					error: `${label} is a live Stripe key; set STRIPE_ALLOW_LIVE=true to opt in.`,
				};
			}
		}
	}
	return { ok: true };
}