#!/usr/bin/env node
/**
 * Cloudflare setup for Community Hub (free tier by default).
 */

import { createInterface } from "node:readline";
import { createWranglerClient } from "./wrangler-exec.mjs";
import { ensureCloudflareResources } from "./resources.mjs";
import { applyPendingMigrations } from "./migrations.mjs";
import { SetupAuthError, SetupAbortedError } from "./errors.mjs";
import { D1_DATABASE_NAME, WORKER_NAME } from "./constants.mjs";
import {
	buildBootstrapAdminSql,
	hashAdminPassword,
} from "../lib/bootstrap-admin-core.mjs";
import { parseSetupArgs } from "./args.mjs";
import { assertFreeTierGuard } from "./billing-guard.mjs";
import { ensureAppSecrets } from "./secrets.mjs";
import { setupResendOptional } from "./resend-setup.mjs";
import { setupStripeOptional } from "./stripe-webhook.mjs";
import { verifyCloudflareTokenPermissions } from "./token-verify.mjs";

function hasCredentials() {
	return Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim());
}

/**
 * @param {string} question
 */
function ask(question) {
	return new Promise((resolve) => {
		const rl = createInterface({ input: process.stdin, output: process.stdout });
		rl.question(question, (answer) => {
			rl.close();
			resolve(answer.trim());
		});
	});
}

/**
 * @param {ReturnType<typeof createWranglerClient>} client
 * @param {boolean} dryRun
 * @param {boolean} nonInteractive
 */
async function ensureAdmin(client, dryRun, nonInteractive) {
	if (dryRun) {
		const email = process.env.SETUP_ADMIN_EMAIL?.trim() || "(prompted email)";
		console.log(`[plan] Would bootstrap admin user for ${email} (no seeded demo admin).`);
		return;
	}
	const email =
		process.env.SETUP_ADMIN_EMAIL?.trim() ||
		(nonInteractive ? "" : await ask("Admin email: "));
	if (!email) {
		if (nonInteractive) {
			console.log("[skip] Admin bootstrap (set SETUP_ADMIN_EMAIL and SETUP_ADMIN_PASSWORD).");
			return;
		}
		throw new SetupAbortedError("Admin email required.");
	}
	const password =
		process.env.SETUP_ADMIN_PASSWORD?.trim() ||
		(nonInteractive ? "" : await ask("Admin password (min 12 characters): "));
	if (!password) {
		if (nonInteractive) {
			console.log("[skip] Admin bootstrap without password.");
			return;
		}
		throw new SetupAbortedError("Admin password required.");
	}
	const hash = await hashAdminPassword(password);
	const sql = buildBootstrapAdminSql(email, hash);
	client.d1Execute(D1_DATABASE_NAME, { remote: true, command: sql });
	console.log(`Admin account ensured for ${email} (skipped if an admin already exists).`);
}

/**
 * @param {boolean} dryRun
 * @param {boolean} nonInteractive
 */
async function confirmDeploy(dryRun, nonInteractive) {
	if (dryRun) {
		console.log("[plan] Would build and deploy Worker (free-tier Workers — confirm before any paid add-on).");
		return false;
	}
	if (process.env.SETUP_CONFIRM_DEPLOY === "yes") return true;
	if (nonInteractive) return false;
	const answer = await ask(
		"Deploy to Cloudflare Workers now? This uses your account's free tier only (y/N): ",
	);
	if (!/^y(es)?$/i.test(answer)) {
		throw new SetupAbortedError("Deploy skipped by user. Re-run setup when ready to deploy.");
	}
	return true;
}

function resolveWorkerUrl(deployOut) {
	const fromEnv = process.env.SETUP_WORKER_URL?.trim();
	if (fromEnv) return fromEnv;
	const urlMatch = deployOut.match(/https:\/\/[^\s]+\.workers\.dev/);
	return urlMatch?.[0] ?? `https://${WORKER_NAME}.<your-subdomain>.workers.dev`;
}

/**
 * @param {{
 *   dryRun?: boolean,
 *   nonInteractive?: boolean,
 *   rotateSecrets?: boolean,
 *   run?: Function,
 *   fetchImpl?: typeof fetch,
 * }} [opts]
 */
export async function runSetup(opts = {}) {
	const dryRun = opts.dryRun ?? false;
	const nonInteractive = opts.nonInteractive ?? false;
	const rotateSecrets = opts.rotateSecrets ?? false;
	const log = (msg) => console.log(msg);
	const client = createWranglerClient(opts.run);
	const fetchImpl = opts.fetchImpl ?? fetch;

	log(
		dryRun
			? "=== Community Hub setup (DRY RUN — no changes) ==="
			: "=== Community Hub setup ===",
	);
	assertFreeTierGuard({ log, dryRun });

	if (!dryRun && !hasCredentials()) {
		try {
			client.whoami();
		} catch {
			throw new SetupAuthError();
		}
	} else if (dryRun) {
		log("[plan] Verify Cloudflare credentials (wrangler login or CLOUDFLARE_API_TOKEN).");
	} else {
		log("Using CLOUDFLARE_API_TOKEN for API access.");
		if (hasCredentials() && !dryRun) {
			await verifyCloudflareTokenPermissions(fetchImpl);
		}
	}

	await ensureCloudflareResources(client, { dryRun, log });
	await applyPendingMigrations(client, { dryRun, remote: true, log });
	await ensureAppSecrets(client, { dryRun, log, rotateSecrets });

	const doDeploy = dryRun ? false : await confirmDeploy(dryRun, nonInteractive);
	let deployOut = "";
	if (doDeploy) {
		const result = client.deploy({ dryRun: false });
		deployOut = result.stdout ?? "";
	} else if (dryRun) {
		log("[plan] Deploy step requires explicit confirmation (never runs in --dry-run).");
	} else if (nonInteractive) {
		log("[skip] Deploy (set SETUP_CONFIRM_DEPLOY=yes to deploy in non-interactive mode).");
	}

	const workerUrl = resolveWorkerUrl(deployOut);
	await setupResendOptional(client, {
		dryRun,
		log,
		fetchImpl,
		ask: nonInteractive ? async () => "" : ask,
	});
	await setupStripeOptional(client, { dryRun, log, workerUrl, fetchImpl });

	await ensureAdmin(client, dryRun, nonInteractive);

	log("");
	log(dryRun ? "Dry run complete. No resources were created or modified." : "Setup complete.");
	log(`Live URL: ${workerUrl}`);
}

export async function main(argv = process.argv) {
	const args = parseSetupArgs(argv);
	try {
		await runSetup({
			dryRun: args.dryRun,
			nonInteractive: args.nonInteractive,
			rotateSecrets: args.rotateSecrets,
		});
	} catch (err) {
		console.error(err instanceof Error ? err.message : String(err));
		process.exit(1);
	}
}