#!/usr/bin/env node
/**
 * Tear down Cloudflare resources created by setup (optional --purge).
 */

import { createInterface } from "node:readline";
import { createWranglerClient } from "../setup/wrangler-exec.mjs";
import { SetupAbortedError, SetupAuthError } from "../setup/errors.mjs";
import {
	D1_DATABASE_NAME,
	KV_NAMESPACE_TITLE,
	R2_BUCKET_NAME,
	WORKER_NAME,
} from "../setup/constants.mjs";
import { deleteStripeWebhookEndpoint } from "../setup/stripe-webhook.mjs";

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

function hasCredentials() {
	return Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim());
}

/**
 * Requires explicit confirmation before destructive teardown on a configured worker.
 */
async function confirmPurgeSafety({ nonInteractive, dryRun, workerName }) {
	if (dryRun || !nonInteractive) {
		if (dryRun) return;
	}
	if (process.env.SETUP_TEARDOWN_PURGE_CONFIRM === "yes") return;
	if (process.env.SETUP_ALLOW_LIVE_TEARDOWN === "yes") return;

	const liveHint = process.env.SETUP_WORKER_URL?.includes("workers.dev") === false;
	if (liveHint && nonInteractive) {
		throw new SetupAbortedError(
			"Teardown --purge on a custom-domain deployment requires SETUP_TEARDOWN_PURGE_CONFIRM=yes or SETUP_ALLOW_LIVE_TEARDOWN=yes.",
		);
	}
	if (nonInteractive) {
		throw new SetupAbortedError(
			"Teardown --purge in non-interactive mode requires SETUP_TEARDOWN_PURGE_CONFIRM=yes.",
		);
	}
	const typed = await ask(
		`Type the Worker name "${workerName}" to confirm --purge (destroys D1/KV/R2 data): `,
	);
	if (typed !== workerName) {
		throw new SetupAbortedError("Teardown purge confirmation did not match.");
	}
}

/**
 * @param {{ dryRun?: boolean, purge?: boolean, nonInteractive?: boolean, run?: Function, fetchImpl?: typeof fetch, log?: (msg: string) => void }} opts
 */
export async function runTeardown(opts = {}) {
	const dryRun = opts.dryRun ?? false;
	const purge = opts.purge ?? false;
	const nonInteractive = opts.nonInteractive ?? false;
	const log = opts.log ?? ((m) => console.log(m));
	const client = createWranglerClient(opts.run);

	log(dryRun ? "=== Teardown (DRY RUN) ===" : purge ? "=== Teardown (PURGE) ===" : "=== Teardown (list) ===");

	if (!dryRun && !hasCredentials()) {
		try {
			client.whoami();
		} catch {
			throw new SetupAuthError();
		}
	}

	if (purge) {
		await confirmPurgeSafety({ nonInteractive, dryRun, workerName: WORKER_NAME });
	}

	const d1List = dryRun ? [] : client.d1List();
	const d1 = Array.isArray(d1List)
		? d1List.find((r) => r?.name === D1_DATABASE_NAME)
		: null;
	const kvList = dryRun ? [] : client.kvList();
	const kv = Array.isArray(kvList)
		? kvList.find((r) => r?.title === KV_NAMESPACE_TITLE)
		: null;
	const r2List = dryRun ? [] : client.r2List();
	const r2 = Array.isArray(r2List)
		? r2List.find((r) => r?.name === R2_BUCKET_NAME || r?.bucket_name === R2_BUCKET_NAME)
		: null;

	log(`D1: ${d1 ? `found ${D1_DATABASE_NAME} (${d1.uuid})` : "not found"}`);
	log(`KV: ${kv ? `found ${KV_NAMESPACE_TITLE} (${kv.id})` : "not found"}`);
	log(`R2: ${r2 ? `found ${R2_BUCKET_NAME}` : "not found"}`);
	log(`Worker: ${WORKER_NAME} (not deleted by teardown — undeploy manually if needed)`);

	const stripeKey = process.env.SETUP_STRIPE_SECRET_KEY?.trim();
	const webhookId = process.env.SETUP_STRIPE_WEBHOOK_ID?.trim();
	if (stripeKey && webhookId) {
		if (dryRun) {
			log(`[plan] Would delete Stripe webhook ${webhookId}`);
		} else if (purge) {
			const ok = await deleteStripeWebhookEndpoint(stripeKey, webhookId, opts.fetchImpl);
			log(ok ? `Deleted Stripe webhook ${webhookId}` : `Stripe webhook delete failed (skipped)`);
		} else {
			log(`Stripe webhook ${webhookId} configured (pass --purge to delete)`);
		}
	}

	if (!purge) {
		log("No resources deleted. Re-run with --purge to remove D1/KV/R2 created by setup.");
		return { purged: false };
	}

	if (dryRun) {
		log("[plan] Would delete R2, KV, and D1 in that order.");
		return { purged: false, dryRun: true };
	}

	if (r2) {
		log(`Deleting R2 bucket ${R2_BUCKET_NAME}…`);
		client.r2Delete(R2_BUCKET_NAME);
	}
	if (kv?.id) {
		log(`Deleting KV namespace ${KV_NAMESPACE_TITLE}…`);
		client.kvDelete(kv.id);
	}
	if (d1) {
		log(`Deleting D1 database ${D1_DATABASE_NAME}…`);
		client.d1Delete(D1_DATABASE_NAME);
	}

	log("Teardown purge complete.");
	return { purged: true };
}

export async function main(argv = process.argv) {
	const { parseTeardownArgs } = await import("../setup/args.mjs");
	const args = parseTeardownArgs(argv);
	try {
		await runTeardown({
			dryRun: args.dryRun,
			purge: args.purge,
			nonInteractive: args.nonInteractive,
		});
	} catch (err) {
		console.error(err instanceof Error ? err.message : String(err));
		process.exit(1);
	}
}