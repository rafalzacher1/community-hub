/**
 * @param {Record<string, string | undefined>} env
 */
export function assertStripeKeysAllowed(env) {
	const allowLive = env.STRIPE_ALLOW_LIVE === "true" || env.SETUP_STRIPE_ALLOW_LIVE === "true";
	for (const [label, value] of [
		["STRIPE_SECRET_KEY", env.STRIPE_SECRET_KEY ?? env.SETUP_STRIPE_SECRET_KEY],
		["STRIPE_PUBLISHABLE_KEY", env.STRIPE_PUBLISHABLE_KEY ?? env.SETUP_STRIPE_PUBLISHABLE_KEY],
	]) {
		if (!value) continue;
		if (/^sk_live_|^pk_live_/i.test(value) && !allowLive) {
			return {
				ok: false,
				error: `${label} is a live Stripe key; set SETUP_STRIPE_ALLOW_LIVE=true to opt in.`,
			};
		}
	}
	return { ok: true };
}