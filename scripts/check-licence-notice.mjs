#!/usr/bin/env node
/**
 * Ensure user-facing licence language says source-available, not bare "open source".
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const SCAN_ROOTS = ["README.md", "LICENSE", "docs", "app/config", "CONTRIBUTING.md", "CODE_OF_CONDUCT.md"];

const BAD =
	/\bopen\s+source\b(?!\s+software)|(?<!not\s)(?<!non-)(?<!OSI\s)\bopen\s+source\b/gi;
function contextAllowsOpenSource(text, index) {
	const start = Math.max(0, index - 100);
	const ctx = text.slice(start, index + 60).replace(/\*\*/g, "");
	return /not\s+osi\s+open\s+source|not\s+open\s+source|never\s+open\s+source|non-osi/i.test(ctx);
}

function collectFiles(path, out) {
	try {
		const st = statSync(path);
		if (st.isFile()) {
			out.push(path);
			return;
		}
	} catch {
		return;
	}
	for (const name of readdirSync(path)) {
		if (name === "node_modules") continue;
		collectFiles(join(path, name), out);
	}
}

const files = [];
for (const entry of SCAN_ROOTS) {
	collectFiles(join(ROOT, entry), files);
}

let problems = 0;
for (const file of files) {
	if (!/\.(md|ts|tsx|mjs)$/.test(file) && !file.endsWith("LICENSE")) continue;
	let text;
	try {
		text = readFileSync(file, "utf8");
	} catch {
		continue;
	}
	const rel = relative(ROOT, file);
	for (const match of text.matchAll(/\bopen\s+source\b/gi)) {
		if (contextAllowsOpenSource(text, match.index ?? 0)) continue;
		const start = Math.max(0, match.index - 80);
		const context = text.slice(start, match.index + 40);
		console.error(`Licence wording: "${rel}" uses "open source" without negation:\n  …${context.replace(/\n/g, " ")}…`);
		problems += 1;
	}
}

if (problems > 0) {
	console.error(`\n${problems} licence-notice issue(s). Use "source-available" or "not OSI open source".`);
	process.exit(1);
}
console.log("Licence notice check passed.");
process.exit(0);