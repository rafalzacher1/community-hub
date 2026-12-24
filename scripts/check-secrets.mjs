#!/usr/bin/env node
/**
 * Scan working tree and full git history for accidental secrets.
 * Exits 1 if likely live credentials are found.
 */
import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..");

const RULES = [
	{ id: "stripe_live", re: /sk_live_[0-9a-zA-Z]{20,}/g, severity: "error" },
	{ id: "stripe_restricted_live", re: /rk_live_[0-9a-zA-Z]{20,}/g, severity: "error" },
	{ id: "cloudflare_global_api", re: /\b[a-f0-9]{32,40}\b.*CF_API|CLOUDFLARE_API_KEY\s*=\s*['"][^'"]+['"]/gi, severity: "warn" },
	{ id: "private_key_block", re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g, severity: "error" },
	{ id: "aws_access_key", re: /AKIA[0-9A-Z]{16}/g, severity: "error" },
	{ id: "github_pat", re: /github_pat_[0-9a-zA-Z_]{20,}/g, severity: "error" },
	{ id: "slack_token", re: /xox[baprs]-[0-9a-zA-Z-]{10,}/g, severity: "error" },
	{ id: "resend_key", re: /re_[0-9a-zA-Z]{20,}/g, severity: "warn" },
];

const SKIP_DIRS = new Set([
	".git",
	"node_modules",
	"build",
	".react-router",
	"test-results",
	"playwright-report",
]);

const ALLOWLIST_PATH_RE =
	/^(tests\/|scripts\/setup\/|\.github\/|docs\/|.*\.md$|.*\.example$|.*\.mjs$)/;

const PLACEHOLDER_RE =
	/(sk_test_|sk_live_x|whsec_x|example\.com|your-secure-password|INSERT|placeholder|not-for-production)/i;

function walk(dir, files = []) {
	for (const name of readdirSync(dir)) {
		if (SKIP_DIRS.has(name)) continue;
		const path = join(dir, name);
		const st = statSync(path);
		if (st.isDirectory()) walk(path, files);
		else files.push(path);
	}
	return files;
}

function isBinary(buf) {
	return buf.includes(0);
}

function scanText(text, source, findings) {
	for (const rule of RULES) {
		rule.re.lastIndex = 0;
		let m;
		while ((m = rule.re.exec(text)) !== null) {
			const snippet = m[0].slice(0, 48);
			if (PLACEHOLDER_RE.test(snippet) || PLACEHOLDER_RE.test(source)) continue;
			findings.push({ rule: rule.id, severity: rule.severity, source, snippet });
		}
	}
}

function scanWorkingTree(findings) {
	for (const file of walk(ROOT)) {
		const rel = relative(ROOT, file);
		if (rel.startsWith("pnpm-lock.yaml")) continue;
		let buf;
		try {
			buf = readFileSync(file);
		} catch {
			continue;
		}
		if (isBinary(buf)) continue;
		const text = buf.toString("utf8");
		if (ALLOWLIST_PATH_RE.test(rel) && !rel.includes(".env")) {
			// Still scan but downgrade warns to info for test fixtures
			const before = findings.length;
			scanText(text, rel, findings);
			for (let i = before; i < findings.length; i++) {
				if (findings[i].severity === "warn") findings[i].severity = "info";
			}
			continue;
		}
		scanText(text, rel, findings);
	}
}

function scanGitHistory(findings) {
	let log = "";
	try {
		log = execSync("git log --all -p --no-color", {
			cwd: ROOT,
			encoding: "utf8",
			maxBuffer: 64 * 1024 * 1024,
		});
	} catch (e) {
		console.warn("Could not scan git history:", e.message);
		return;
	}
	for (const rule of RULES) {
		if (rule.severity !== "error") continue;
		rule.re.lastIndex = 0;
		let m;
		while ((m = rule.re.exec(log)) !== null) {
			const snippet = m[0].slice(0, 48);
			if (PLACEHOLDER_RE.test(snippet)) continue;
			findings.push({
				rule: rule.id,
				severity: "error",
				source: "git-history",
				snippet,
			});
			break;
		}
	}
}

const findings = [];
scanWorkingTree(findings);
scanGitHistory(findings);

const errors = findings.filter((f) => f.severity === "error");
const warns = findings.filter((f) => f.severity === "warn");

console.log("Secret scan summary");
console.log(`  errors: ${errors.length}`);
console.log(`  warnings: ${warns.length}`);
console.log(`  informational: ${findings.length - errors.length - warns.length}`);

for (const f of [...errors, ...warns].slice(0, 20)) {
	console.log(`  [${f.severity}] ${f.rule} in ${f.source}: ${f.snippet}`);
}
if (errors.length + warns.length > 20) {
	console.log(`  … and ${errors.length + warns.length - 20} more`);
}

if (errors.length > 0) process.exit(1);
process.exit(0);