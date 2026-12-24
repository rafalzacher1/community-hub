import { randomBytes } from "node:crypto";

export const ROTATABLE_SECRETS = ["SESSION_SECRET", "AUTH_TOKEN_PEPPER", "AUDIT_IP_HASH_SECRET"];

function envKeyForSecret(name) {
	if (name === "SESSION_SECRET") return "SETUP_SESSION_SECRET";
	return `SETUP_${name}`;
}

/**
 * @param {ReturnType<import('./wrangler-exec.mjs').createWranglerClient>} client
 * @param {{ dryRun: boolean, log: (msg: string) => void, rotateSecrets: boolean }} ctx
 */
export async function ensureAppSecrets(client, ctx) {
	for (const name of ROTATABLE_SECRETS) {
		const envKey = envKeyForSecret(name);
		const fromEnv = process.env[envKey]?.trim();
		const mustWrite = ctx.rotateSecrets || !fromEnv;
		if (!mustWrite && fromEnv) {
			if (ctx.dryRun) {
				ctx.log(`[plan] Would store ${name} from ${envKey} via wrangler secret put (value not printed).`);
				continue;
			}
			client.secretPut(name, fromEnv, { dryRun: false });
			continue;
		}
		const value = fromEnv && !ctx.rotateSecrets ? fromEnv : randomBytes(32).toString("base64url");
		if (ctx.dryRun) {
			ctx.log(
				`[plan] Would ${ctx.rotateSecrets ? "rotate" : "set"} ${name} via wrangler secret put (value not printed).`,
			);
			continue;
		}
		ctx.log(
			ctx.rotateSecrets
				? `Rotating ${name} (not printed)…`
				: `Setting ${name} via wrangler secret put (not printed)…`,
		);
		client.secretPut(name, value, { dryRun: false });
	}
}