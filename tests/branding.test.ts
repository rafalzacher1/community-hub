import { describe, it, expect } from "vitest";
import { siteConfig } from "../app/config/site";

describe("site branding config", () => {
  it("uses neutral demo copy", () => {
    expect(siteConfig.hero.title).not.toMatch(/UK Student|UKSEDS|Space Charity/i);
    expect(siteConfig.faqs.some((f) => /UK Students for the Exploration/i.test(f.answer))).toBe(false);
  });

  it("leaves social links empty by default", () => {
    expect(siteConfig.footer.social).toEqual([]);
  });
});