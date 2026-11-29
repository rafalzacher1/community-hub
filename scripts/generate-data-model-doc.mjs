#!/usr/bin/env node
/**
 * Generate docs/data-model.md from schema/tables/*.sql
 *
 *   node scripts/generate-data-model-doc.mjs
 *   node scripts/generate-data-model-doc.mjs --check
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const TABLES_DIR = join(ROOT, "schema", "tables");
const OUT = join(ROOT, "docs", "data-model.md");

const TABLE_RE = /CREATE TABLE IF NOT EXISTS (\w+)\s*\(([\s\S]*?)\);/gi;
const COLUMN_RE = /^\s*(\w+)\s+[\w()]+/;

function parseTables(sql) {
  const tables = [];
  let m;
  TABLE_RE.lastIndex = 0;
  while ((m = TABLE_RE.exec(sql)) !== null) {
    const name = m[1];
    const body = m[2];
    const columns = [];
    for (const line of body.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("--") || trimmed.startsWith("UNIQUE") || trimmed.startsWith("CHECK")) continue;
      if (trimmed.startsWith("PRIMARY KEY") || trimmed.startsWith("FOREIGN KEY") || trimmed.startsWith("CONSTRAINT")) continue;
      const col = COLUMN_RE.exec(trimmed);
      if (col) columns.push(col[1]);
    }
    tables.push({ name, columns });
  }
  return tables;
}

function buildMarkdown(tables) {
  const lines = [
    "# Data model reference",
    "",
    "_Generated from `schema/tables/*.sql`. Do not edit by hand — run `pnpm run docs:data-model`._",
    "",
    "| Table | Columns (summary) |",
    "|-------|-------------------|",
  ];
  for (const t of tables) {
    const preview = t.columns.slice(0, 12).join(", ");
    const more = t.columns.length > 12 ? ` (+${t.columns.length - 12} more)` : "";
    lines.push(`| \`${t.name}\` | ${preview}${more} |`);
  }
  lines.push("", "## Source fragments", "");
  for (const f of readdirSync(TABLES_DIR).filter((x) => x.endsWith(".sql")).sort()) {
    lines.push(`- \`schema/tables/${f}\``);
  }
  lines.push("");
  return lines.join("\n");
}

function main() {
  const check = process.argv.includes("--check");
  let sql = "";
  for (const f of readdirSync(TABLES_DIR).filter((x) => x.endsWith(".sql")).sort()) {
    sql += readFileSync(join(TABLES_DIR, f), "utf-8") + "\n";
  }
  const md = buildMarkdown(parseTables(sql));
  if (check) {
    let existing;
    try {
      existing = readFileSync(OUT, "utf-8");
    } catch {
      console.error("docs/data-model.md is missing. Run: pnpm run docs:data-model");
      process.exit(1);
    }
    if (existing !== md) {
      console.error("docs/data-model.md is out of date. Run: pnpm run docs:data-model");
      process.exit(1);
    }
    console.log("docs/data-model.md is up to date.");
    return;
  }
  writeFileSync(OUT, md);
  console.log(`Wrote ${OUT}`);
}

main();