import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { PUBLIC_ROUTE_MODULES } from "../app/lib/public-route-allowlist";
import { routeUsesCanGuard } from "../app/lib/permissions.server";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function routeModulesFromConfig(): string[] {
	const routesPath = join(REPO_ROOT, "app/routes.ts");
	const source = readFileSync(routesPath, "utf8");
	const modules = new Set<string>();
	const re = /"((?:pages|api|components)\/[^"]+)"/g;
	for (const match of source.matchAll(re)) {
		const mod = match[1];
		if (mod.endsWith(".tsx") || mod.endsWith(".ts")) {
			modules.add(mod);
		}
	}
	return [...modules].sort();
}

describe("route permission coverage", () => {
	const modules = routeModulesFromConfig();

	it("enumerates every app/routes.ts module", () => {
		expect(modules.length).toBeGreaterThan(10);
		expect(modules).toContain("api/login.tsx");
		expect(modules).toContain("pages/dashboard/admins/route.tsx");
	});

	for (const mod of modules) {
		it(`${mod} uses can() guards or is on the public allowlist`, () => {
			const allowed = PUBLIC_ROUTE_MODULES.has(mod);
			const filePath = join(REPO_ROOT, "app", mod);
			const source = readFileSync(filePath, "utf8");
			expect(allowed || routeUsesCanGuard(source)).toBe(true);
		});
	}
});