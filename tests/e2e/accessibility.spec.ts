import { test } from "@playwright/test";
import { expectBaselineAccessibility, MAIN_PAGES } from "./helpers/a11y";

test.describe("accessibility baselines", () => {
	for (const path of MAIN_PAGES) {
		test(`landmarks and forms on ${path}`, async ({ page }) => {
			await expectBaselineAccessibility(page, path);
		});
	}

});