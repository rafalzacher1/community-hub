#!/usr/bin/env node
/**
 * Opt-in local D1 seed (sample org data). Never runs on remote.
 *
 *   COMMUNITY_HUB_SEED_LOCAL=yes pnpm run seed:local
 */
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log("Usage: COMMUNITY_HUB_SEED_LOCAL=yes pnpm run seed:local");
  process.exit(0);
}
if (args.includes("--remote")) {
  console.error("Refusing: seed is local-only. Remove --remote.");
  process.exit(1);
}
if (process.env.COMMUNITY_HUB_SEED_LOCAL !== "yes") {
  console.error(
    "Refusing: set COMMUNITY_HUB_SEED_LOCAL=yes to confirm local-only sample data.\n" +
      "This does not create a site admin — use scripts/bootstrap-admin.mjs for that."
  );
  process.exit(1);
}

const wranglerArgs = [
  "d1",
  "execute",
  "community_hub",
  "--local",
  "--file=seed-m4-local.sql",
  ...args.filter((a) => a !== "--local"),
];

console.log("Applying local seed (seed-m4-local.sql)…");
const result = spawnSync("pnpm", ["exec", "wrangler", ...wranglerArgs], {
  stdio: "inherit",
  shell: false,
});
process.exit(result.status ?? 1);