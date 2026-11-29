import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MIGRATIONS_DIR = "migrations";

/**
 * @returns {string[]}
 */
export function listMigrationFiles() {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d+_.+\.sql$/i.test(f))
    .sort();
}

/**
 * @param {ReturnType<import('./wrangler-exec.mjs').createWranglerClient>} client
 * @param {{ dryRun: boolean, remote: boolean, log: (msg: string) => void }} ctx
 */
export async function applyPendingMigrations(client, ctx) {
  const files = listMigrationFiles();
  const remote = ctx.remote;

  let applied = new Set();
  if (!ctx.dryRun) {
    try {
      const out = client.d1Execute("community_hub", {
        remote,
        command: "SELECT name FROM schema_migrations",
      });
      const matches = [...out.matchAll(/([0-9]+_[^\s|]+\.sql)/g)];
      for (const m of matches) applied.add(m[1]);
    } catch {
      applied = new Set();
    }
  }

  const needsBaseline = !ctx.dryRun && applied.size === 0;
  if (needsBaseline) {
    ctx.log("[plan] Apply baseline schema.sql (fresh database)");
    client.d1Execute("community_hub", { remote, file: "schema.sql" });
    client.d1Execute("community_hub", {
      remote,
      file: join(MIGRATIONS_DIR, "0004_schema_migrations_table.sql"),
    });
    client.d1Execute("community_hub", {
      remote,
      command: `INSERT OR IGNORE INTO schema_migrations (name) VALUES ('schema.sql')`,
    });
    applied.add("schema.sql");
  } else if (ctx.dryRun) {
    ctx.log("[plan] If database is empty: apply schema.sql, then migration files in order");
  }

  const legacySkipOnFresh = /^000[123]_/;

  for (const file of files) {
    if (applied.has(file)) {
      ctx.log(`[skip] Migration already applied: ${file}`);
      continue;
    }
    if (needsBaseline && legacySkipOnFresh.test(file)) {
      ctx.log(`[skip] Legacy migration not required on fresh schema: ${file}`);
      if (!ctx.dryRun) {
        client.d1Execute("community_hub", {
          remote,
          command: `INSERT OR IGNORE INTO schema_migrations (name) VALUES ('${file.replace(/'/g, "''")}')`,
        });
      }
      continue;
    }
    ctx.log(`[plan] Apply migration: ${file}`);
    if (!ctx.dryRun) {
      client.d1Execute("community_hub", { remote, file: join(MIGRATIONS_DIR, file) });
      client.d1Execute("community_hub", {
        remote,
        command: `INSERT OR IGNORE INTO schema_migrations (name) VALUES ('${file.replace(/'/g, "''")}')`,
      });
    }
  }
}