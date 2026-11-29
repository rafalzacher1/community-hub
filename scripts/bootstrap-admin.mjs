#!/usr/bin/env node
/**
 * One-time bootstrap: create the first admin user in local or remote D1.
 *
 * Usage:
 *   node scripts/bootstrap-admin.mjs --email you@example.com --password 'your-secure-password'
 *   node scripts/bootstrap-admin.mjs --remote   # prompts for email/password
 */

import { createInterface } from "node:readline";
import { spawnSync } from "node:child_process";
import {
  buildBootstrapAdminSql,
  hashAdminPassword,
  MIN_PASSWORD_LENGTH,
} from "./lib/bootstrap-admin-core.mjs";

function parseArgs(argv) {
  const out = { remote: false, email: null, password: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--remote") out.remote = true;
    else if (argv[i] === "--email" && argv[i + 1]) out.email = argv[++i];
    else if (argv[i] === "--password" && argv[i + 1]) out.password = argv[++i];
  }
  return out;
}

function prompt(label, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    if (!hidden) {
      rl.question(label, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
      return;
    }
    process.stdout.write(label);
    const stdin = process.openStdin();
    let buf = "";
    const onData = (ch) => {
      const c = String(ch);
      if (c === "\n" || c === "\r" || c === "\u0004") {
        stdin.removeListener("data", onData);
        process.stdout.write("\n");
        rl.close();
        resolve(buf);
      } else {
        buf += c;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const args = parseArgs(process.argv);
  let email = args.email;
  let password = args.password;
  if (!email) email = await prompt("Admin email: ");
  if (!password) password = await prompt(`Admin password (min ${MIN_PASSWORD_LENGTH} chars): `, { hidden: true });

  if (!email) {
    console.error("Email is required.");
    process.exit(1);
  }

  const hash = await hashAdminPassword(password);
  const sql = buildBootstrapAdminSql(email, hash);

  const flag = args.remote ? "--remote" : "--local";
  const cmd = ["wrangler", "d1", "execute", "community_hub", flag, "--command", sql];
  const result = spawnSync("pnpm", ["exec", ...cmd], { stdio: "inherit", shell: false });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  console.log(`Admin account ensured for ${email} (${flag.replace("--", "")} D1).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});