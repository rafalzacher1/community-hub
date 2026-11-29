import { describe, it, expect } from "vitest";
import { validateCustomFieldValue, validateFieldDefInput } from "../app/lib/custom-fields/validate.server";
import { fieldVisibleToViewer } from "../app/lib/custom-fields/visibility.server";
import { validateProfilePhotoBytes } from "../app/lib/profile-photo.server";
import { can, permissionUser } from "../app/lib/permissions";

describe("custom field validation", () => {
	it("enforces required member fields", () => {
		const r = validateCustomFieldValue(
			{ type: "text", label: "Department", required: true, options: [] },
			"",
		);
		expect(r.ok).toBe(false);
	});

	it("validates select options", () => {
		const ok = validateCustomFieldValue(
			{
				type: "single_select",
				label: "Tier",
				required: true,
				options: ["A", "B"],
			},
			"A",
		);
		expect(ok.ok).toBe(true);
		const bad = validateCustomFieldValue(
			{
				type: "single_select",
				label: "Tier",
				required: true,
				options: ["A", "B"],
			},
			"Z",
		);
		expect(bad.ok).toBe(false);
	});

	it("accepts Q15 field types in defs", () => {
		const r = validateFieldDefInput({
			scope: "member",
			key: "linkedin_url",
			label: "LinkedIn",
			type: "url",
			visibility: "directory",
		});
		expect(r.ok).toBe(true);
	});
});

describe("field visibility", () => {
	it("hides admin-only fields from directory viewers", () => {
		expect(fieldVisibleToViewer("admin", "directory")).toBe(false);
		expect(fieldVisibleToViewer("directory", "directory")).toBe(true);
		expect(fieldVisibleToViewer("member", "directory")).toBe(false);
	});

	it("shows all fields to owner and admin", () => {
		expect(fieldVisibleToViewer("admin", "owner")).toBe(true);
		expect(fieldVisibleToViewer("member", "admin")).toBe(true);
	});
});

describe("profile photo upload rules", () => {
	it("rejects oversized uploads", () => {
		const big = new Uint8Array(2 * 1024 * 1024 + 1);
		const r = validateProfilePhotoBytes(big);
		expect(r.ok).toBe(false);
	});

	it("rejects non-image bytes", () => {
		const r = validateProfilePhotoBytes(new TextEncoder().encode("not an image"));
		expect(r.ok).toBe(false);
	});

	it("accepts minimal PNG header", () => {
		const png = new Uint8Array([
			0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
		]);
		const r = validateProfilePhotoBytes(png);
		expect(r.ok).toBe(true);
	});
});

describe("marketing consent", () => {
	it("records consent with timestamp", async () => {
		const rows: { purpose: string; granted: number; at: string }[] = [];
		const db = {
			prepare: (sql: string) => ({
				bind: (...args: unknown[]) => ({
					run: async () => {
						if (sql.includes("INSERT INTO consents")) {
							rows.push({
								purpose: String(args[1]),
								granted: Number(args[2]),
								at: String(args[5]),
							});
						}
						return { meta: { changes: 1 } };
					},
					first: async () =>
						rows.length
							? {
									purpose: rows[0].purpose,
									granted: rows[0].granted,
									source: "profile",
									policy_version: "2026-01",
									at: rows[0].at,
								}
							: null,
					all: async () => ({ results: [] }),
				}),
			}),
		} as unknown as D1Database;
		const { recordMarketingConsent, getLatestMarketingConsent } = await import(
			"../app/lib/consents.server"
		);
		await recordMarketingConsent(db, 1, true, "profile");
		const latest = await getLatestMarketingConsent(db, 1);
		expect(latest?.granted).toBe(true);
		expect(latest?.at).toBeTruthy();
	});
});

describe("profile edit permissions", () => {
	it("forbids editing another member's profile", () => {
		const u = permissionUser({
			id: 2,
			site_role: "member",
			account_status: "active",
			membership_status: "active",
		});
		expect(
			can(u, "edit_own_profile", { ownerId: 5, fieldScope: "basic" }),
		).toBe(false);
		expect(can(u, "edit_own_profile", { ownerId: 2, fieldScope: "basic" })).toBe(
			true,
		);
	});
});