#!/usr/bin/env node
/**
 * One-time bootstrap: create the first admin user in local or remote D1.
 *
 * Usage:
 *   node scripts/bootstrap-admin.mjs --email you@example.com --password 'your-secure-password'
 *   node scripts/bootstrap-admin.mjs --remote   # prompts for email/password
 *
 * Password must be at least 12 characters (same rule as registration).
 */

import { createInterface } from "node:readline";
import { spawnSync } from "node:child_process";
import bcrypt from "bcryptjs";

const MIN_PASSWORD_LENGTH = 12;
const BCRYPT_ROUNDS = 12;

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

function sqlEscape(value) {
  return value.replace(/'/g, "''");
}

async function main() {
  const args = parseArgs(process.argv);
  let email = args.email;
  let password = args.password;
  if (!email) email = await prompt("Admin email: ");
  if (!password) password = await prompt("Admin password (min 12 chars): ", { hidden: true });

  if (!email) {
    console.error("Email is required.");
    process.exit(1);
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    console.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const sql = `
INSERT OR IGNORE INTO memberships (name) VALUES ('admin');
INSERT INTO users (email, password, membership_id, firstName, lastName, status)
SELECT
  '${sqlEscape(email)}',
  '${sqlEscape(hash)}',
  (SELECT id FROM memberships WHERE lower(name) = 'admin' LIMIT 1),
  'Admin',
  'User',
  'active'
WHERE NOT EXISTS (SELECT 1 FROM users u JOIN memberships m ON m.id = u.membership_id WHERE lower(m.name) = 'admin');
`.trim();

  const flag = args.remote ? "--remote" : "--local";
  const cmd = ["wrangler", "d1", "execute", "community_hub", flag, "--command", sql];
  const result = spawnSync("npx", cmd, { stdio: "inherit", shell: false });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  console.log(`Admin account ensured for ${email} (${flag.replace("--", "")} D1).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});