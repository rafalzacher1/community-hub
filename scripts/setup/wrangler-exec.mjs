import { spawnSync } from "node:child_process";
import { throwIfMissingScope } from "./errors.mjs";

/**
 * @typedef {{ stdout: string, stderr: string, status: number | null }} ExecResult
 */

/**
 * @param {string[]} args
 * @param {{ json?: boolean, stdin?: string }} [opts]
 * @returns {ExecResult}
 */
export function defaultWranglerRun(args, opts = {}) {
  const full = ["wrangler", ...args];
  if (opts.json && !args.includes("--json")) {
    full.push("--json");
  }
  const result = spawnSync("pnpm", ["exec", ...full], {
    encoding: "utf-8",
    env: process.env,
    input: opts.stdin,
  });
  return {
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
    status: result.status,
  };
}

/**
 * @param {(args: string[], opts?: { json?: boolean }) => ExecResult} run
 */
export function createWranglerClient(run = defaultWranglerRun) {
  return {
    run,
    whoami() {
      const r = run(["whoami"]);
      if (r.status !== 0) throw new Error(r.stderr || "wrangler whoami failed");
      return r.stdout;
    },
    d1List() {
      const r = run(["d1", "list"], { json: true });
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "D1 Read");
        throw new Error(r.stderr || "wrangler d1 list failed");
      }
      try {
        return JSON.parse(r.stdout);
      } catch {
        return [];
      }
    },
    d1Create(name) {
      const r = run(["d1", "create", name]);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "D1 Edit");
        throw new Error(r.stderr || `wrangler d1 create ${name} failed`);
      }
      const match = r.stdout.match(/database_id\s*=\s*["']?([a-f0-9-]+)/i);
      return match?.[1] ?? null;
    },
    d1Execute(dbName, { remote, file, command }) {
      const args = ["d1", "execute", dbName];
      if (remote) args.push("--remote");
      else args.push("--local");
      if (file) args.push(`--file=${file}`);
      if (command) args.push("--command", command);
      const r = run(args);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "D1 Edit");
        throw new Error(r.stderr || "wrangler d1 execute failed");
      }
      return r.stdout;
    },
    kvList() {
      const r = run(["kv", "namespace", "list"], { json: true });
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "Workers KV Storage Edit");
        throw new Error(r.stderr || "wrangler kv namespace list failed");
      }
      try {
        return JSON.parse(r.stdout);
      } catch {
        return [];
      }
    },
    kvCreate(title) {
      const r = run(["kv", "namespace", "create", title]);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "Workers KV Storage Edit");
        throw new Error(r.stderr || `wrangler kv namespace create ${title} failed`);
      }
      const match = r.stdout.match(/id\s*=\s*["']?([a-f0-9]+)/i);
      return match?.[1] ?? null;
    },
    r2List() {
      const r = run(["r2", "bucket", "list"], { json: true });
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "Workers R2 Storage Edit");
        throw new Error(r.stderr || "wrangler r2 bucket list failed");
      }
      try {
        return JSON.parse(r.stdout);
      } catch {
        return [];
      }
    },
    r2Create(name) {
      const r = run(["r2", "bucket", "create", name]);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "Workers R2 Storage Edit");
        throw new Error(r.stderr || `wrangler r2 bucket create ${name} failed`);
      }
      return true;
    },
    secretPut(name, value, { dryRun }) {
      if (dryRun) return;
      const r = run(["secret", "put", name], { stdin: value });
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr ?? "", "Workers Scripts Edit");
        throw new Error(r.stderr || `wrangler secret put ${name} failed`);
      }
    },
    deploy({ dryRun }) {
      if (dryRun) return { stdout: "[dry-run] deploy skipped" };
      const build = spawnSync("pnpm", ["run", "build"], { encoding: "utf-8", env: process.env });
      if (build.status !== 0) throw new Error(build.stderr || "build failed");
      const r = run(["deploy"]);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "Workers Scripts Edit");
        throw new Error(r.stderr || "wrangler deploy failed");
      }
      return r;
    },
    d1Delete(name) {
      const r = run(["d1", "delete", name]);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "D1 Edit");
        throw new Error(r.stderr || `wrangler d1 delete ${name} failed`);
      }
      return true;
    },
    kvDelete(id) {
      const r = run(["kv", "namespace", "delete", "--namespace-id", id]);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "Workers KV Storage Edit");
        throw new Error(r.stderr || "wrangler kv namespace delete failed");
      }
      return true;
    },
    r2Delete(name) {
      const r = run(["r2", "bucket", "delete", name]);
      if (r.status !== 0) {
        throwIfMissingScope(r.stderr, "Workers R2 Storage Edit");
        throw new Error(r.stderr || `wrangler r2 bucket delete ${name} failed`);
      }
      return true;
    },
  };
}