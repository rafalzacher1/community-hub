import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function runNodeScript(rel: string): number {
	const res = spawnSync(process.execPath, [join(ROOT, rel)], {
		cwd: ROOT,
		encoding: "utf8",
	});
	if (res.status !== 0) {
		console.error(res.stdout);
		console.error(res.stderr);
	}
	return res.status ?? 1;
}

describe("release readiness checks", () => {
	it("check:secrets passes (no live credentials in tree or history)", () => {
		expect(runNodeScript("scripts/check-secrets.mjs")).toBe(0);
	});

	it("check:licence-notice passes", () => {
		expect(runNodeScript("scripts/check-licence-notice.mjs")).toBe(0);
	});
});