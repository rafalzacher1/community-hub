import { expect, type Page } from "@playwright/test";

const MAIN_PAGES = ["/", "/login", "/register", "/about"];

export async function expectBaselineAccessibility(page: Page, path: string): Promise<void> {
	await page.goto(path);
	const skip = page.locator('a[href="#main-content"]');
	await expect(skip).toBeAttached();
	await skip.focus();
	await expect(skip).toBeFocused();

	const mains = page.locator("main#main-content, main[id='main-content']");
	await expect(mains).toHaveCount(1);

	const h1 = page.locator("h1");
	await expect(h1).toHaveCount(1);

	const unlabeled = page.locator(
		"input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([aria-label]):not([aria-labelledby]):not([id])",
	);
	expect(await unlabeled.count()).toBe(0);

	const unlabeledSelect = page.locator("select:not([aria-label]):not([aria-labelledby]):not([id])");
	expect(await unlabeledSelect.count()).toBe(0);

	const brokenImages = await page.evaluate(() => {
		const imgs = [...document.querySelectorAll("img")];
		return imgs.filter((img) => !(img as HTMLImageElement).alt?.trim()).map((img) => img.src);
	});
	expect(brokenImages, "images must have non-empty alt").toEqual([]);

	const header = page.locator("header");
	await expect(header.first()).toBeVisible();
}

export { MAIN_PAGES };