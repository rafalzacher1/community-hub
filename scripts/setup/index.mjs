#!/usr/bin/env node
/**
 * Cloudflare setup for Community Hub (free tier by default).
 *
 * Usage:
 *   pnpm run setup
 *   pnpm run setup -- --dry-run
 *
 * Non-interactive:
 *   SETUP_CONFIRM_DEPLOY=yes SETUP_ADMIN_EMAIL=... SETUP_ADMIN_PASSWORD=... pnpm run setup
 */

import { createInterface } from "node:readline";
import { randomBytes } from "node:crypto";
import { createWranglerClient } from "./wrangler-exec.mjs";
import { ensureCloudflareResources } from "./resources.mjs";
import { applyPendingMigrations } from "./migrations.mjs";
import { SetupAuthError, SetupAbortedError } from "./errors.mjs";
import { D1_DATABASE_NAME, WORKER_NAME } from "./constants.mjs";
import {
  buildBootstrapAdminSql,
  hashAdminPassword,
} from "../lib/bootstrap-admin-core.mjs";

function parseArgs(argv) {
  return {
    dryRun: argv.includes("--dry-run"),
  };
}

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
 */
async function ensureSessionSecret(client, dryRun) {
  const fromEnv = process.env.SETUP_SESSION_SECRET?.trim();
  const secret = fromEnv || randomBytes(32).toString("base64url");
  if (dryRun) {
    console.log("[plan] Would store SESSION_SECRET via `wrangler secret put SESSION_SECRET` (value not printed).");
    return;
  }
  if (!fromEnv) {
    console.log("Generated SESSION_SECRET for Worker (not printed). Storing with wrangler secret put…");
  }
  client.secretPut("SESSION_SECRET", secret, { dryRun: false });
}

/**
 * @param {ReturnType<typeof createWranglerClient>} client
 * @param {boolean} dryRun
 */
async function ensureAdmin(client, dryRun) {
  if (dryRun) {
    const email = process.env.SETUP_ADMIN_EMAIL?.trim() || "(prompted email)";
    console.log(`[plan] Would bootstrap admin user for ${email} (no seeded demo admin).`);
    return;
  }
  const email = process.env.SETUP_ADMIN_EMAIL?.trim() || (await ask("Admin email: "));
  const password =
    process.env.SETUP_ADMIN_PASSWORD?.trim() ||
    (await ask("Admin password (min 12 characters): "));
  const hash = await hashAdminPassword(password);
  const sql = buildBootstrapAdminSql(email, hash);
  client.d1Execute(D1_DATABASE_NAME, { remote: true, command: sql });
  console.log(`Admin account ensured for ${email} (skipped if an admin already exists).`);
}

/**
 * @param {boolean} dryRun
 */
async function confirmDeploy(dryRun) {
  if (dryRun) {
    console.log("[plan] Would build and deploy Worker (free-tier Workers — confirm before any paid add-on).");
    return false;
  }
  if (process.env.SETUP_CONFIRM_DEPLOY === "yes") return true;
  const answer = await ask(
    "Deploy to Cloudflare Workers now? This uses your account's free tier only (y/N): "
  );
  if (!/^y(es)?$/i.test(answer)) {
    throw new SetupAbortedError("Deploy skipped by user. Re-run setup when ready to deploy.");
  }
  return true;
}

/**
 * @param {boolean} dryRun
 * @param {(args: string[], opts?: object) => import('./wrangler-exec.mjs').ExecResult} [run]
 */
export async function runSetup({ dryRun = false, run } = {}) {
  const log = (msg) => console.log(msg);
  const client = createWranglerClient(run);

  log(dryRun ? "=== Community Hub setup (DRY RUN — no changes) ===" : "=== Community Hub setup ===");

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
  }

  await ensureCloudflareResources(client, { dryRun, log });
  await applyPendingMigrations(client, { dryRun, remote: true, log });
  await ensureSessionSecret(client, dryRun);

  const doDeploy = dryRun ? false : await confirmDeploy(dryRun);
  let deployOut = "";
  if (doDeploy) {
    const result = client.deploy({ dryRun: false });
    deployOut = result.stdout ?? "";
  } else if (dryRun) {
    log("[plan] Deploy step requires explicit confirmation (never runs in --dry-run).");
  }

  await ensureAdmin(client, dryRun);

  const urlMatch = deployOut.match(/https:\/\/[^\s]+\.workers\.dev/);
  const url = urlMatch?.[0] ?? `https://${WORKER_NAME}.<your-subdomain>.workers.dev`;
  log("");
  log(dryRun ? "Dry run complete. No resources were created or modified." : "Setup complete.");
  log(`Live URL: ${url}`);
}

export async function main() {
  const { dryRun } = parseArgs(process.argv);
  try {
    await runSetup({ dryRun });
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}