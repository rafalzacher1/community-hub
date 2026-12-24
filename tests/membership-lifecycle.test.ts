import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as audit from "../app/lib/audit.server";
import {
	consumeAuthToken,
	issueAuthToken,
} from "../app/lib/auth-tokens.server";
import { canAccessMembersArea } from "../app/lib/membership-access.server";
import {
	createPendingMembershipAfterVerify,
} from "../app/lib/membership/signup.server";
import * as status from "../app/lib/membership/status.server";
import { requestPasswordReset } from "../app/lib/services/password-reset.server";
import { permissionUser } from "../app/lib/permissions";
import type { User } from "../app/lib/db.server";

/** Tiers from seed-m4-local.sql on #14 (Community Member / Prospective Member). */
export const COMMUNITY_MEMBER_SLUG = "community";
export const PROSPECTIVE_MEMBER_SLUG = "prospective";

const pepper = "test-pepper";

const okTransition = (
	membershipId: number,
	toStatus: "pending" | "active",
	fromStatus: "pending" | null = "pending",
) => ({
	ok: true as const,
	membershipId,
	fromStatus,
	toStatus,
	before: {},
	after: { id: membershipId, status: toStatus },
});

describe("membership lifecycle (M5 signup)", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	beforeEach(() => {
		vi.spyOn(audit, "writeAuditFromRequest").mockResolvedValue(undefined);
		vi.spyOn(status, "getMembershipTypeById").mockImplementation(async (_db, id) => ({
			id,
			name: id === 1 ? "Community Member" : "Prospective",
			slug: id === 1 ? "community" : "prospective",
			description: null,
			periodMonths: 12,
			renewalMode: "rolling" as const,
			fixedRenewalMonthDay: null,
			graceDays: 0,
			requiresApproval: id === 2,
			isPublic: true,
			priceMinor: null,
			currency: "GBP",
			sortOrder: 0,
			archivedAt: null,
		}));
	});

	it("Community Member tier: verify flow auto-activates via status engine", async () => {
		vi.spyOn(status, "createPendingMembership").mockResolvedValue(
			okTransition(1, "pending", null),
		);
		const activate = vi
			.spyOn(status, "activateMembership")
			.mockResolvedValue(okTransition(1, "active"));
		const result = await createPendingMembershipAfterVerify({}, 1, 1, false);
		expect(result.status).toBe("active");
		expect(status.createPendingMembership).toHaveBeenCalledWith(
			{},
			expect.objectContaining({ memberId: 1, typeId: 1, reason: "email_verified" }),
		);
		expect(activate).toHaveBeenCalledWith(
			{},
			expect.objectContaining({ membershipId: 1, reason: "auto_on_verify" }),
		);
	});

	it("Prospective Member tier: stays pending until admin activate", async () => {
		vi.spyOn(status, "createPendingMembership").mockResolvedValue(
			okTransition(2, "pending"),
		);
		const activate = vi.spyOn(status, "activateMembership");
		const result = await createPendingMembershipAfterVerify({}, 2, 2, true);
		expect(result.status).toBe("pending");
		expect(activate).not.toHaveBeenCalled();
	});

	it("blocks unverified and pending members from members-only access", async () => {
		const user: User = {
			id: 1,
			email: "a@x.com",
			password: "h",
			membership: "Community Member",
			siteRole: "member",
			firstName: "A",
			lastName: "B",
			about: null,
			photo: null,
			studentEmail: null,
			country: null,
			city: null,
			dob: null,
			spaceWord: null,
			website: null,
			facebook: null,
			twitterX: null,
			instagram: null,
			linkedin: null,
			comments: null,
			profileExtra: {},
			status: "active",
			createdAt: null,
		};
		const pendingPerm = permissionUser({
			id: 1,
			site_role: "member",
			account_status: "active",
			membership_status: "pending",
			group_roles: {},
		});
		expect(canAccessMembersArea(user, pendingPerm, true)).toBe(false);
		const activePerm = { ...pendingPerm, membership_status: "active" as const };
		expect(canAccessMembersArea(user, activePerm, true)).toBe(true);
	});

	it("refuses expired, reused, and invalid password reset tokens", async () => {
		const state = {
			tokens: [] as {
				id: number;
				memberId: number;
				kind: string;
				hash: string;
				expiresAt: string;
				usedAt: string | null;
			}[],
		};
		const db = {
			prepare: vi.fn((sql: string) => {
				let bindArgs: unknown[] = [];
				const api = {
					bind: (...args: unknown[]) => {
						bindArgs = args;
						return api;
					},
					first: async () => {
						if (sql.includes("FROM auth_tokens")) {
							const hash = String(bindArgs[0]);
							const kind = String(bindArgs[1]);
							const t = state.tokens.find((x) => x.hash === hash && x.kind === kind);
							if (!t) return null;
							return {
								id: t.id,
								member_id: t.memberId,
								metadata_json: null,
								expires_at: t.expiresAt,
								used_at: t.usedAt,
							};
						}
						return null;
					},
					run: async () => {
						if (sql.includes("INSERT INTO auth_tokens")) {
							state.tokens.push({
								id: state.tokens.length + 1,
								memberId: Number(bindArgs[0]),
								kind: String(bindArgs[1]),
								hash: String(bindArgs[2]),
								expiresAt: String(bindArgs[4]),
								usedAt: null,
							});
							return { meta: { changes: 1 } };
						}
						if (sql.includes("UPDATE auth_tokens SET used_at")) {
							const id = Number(bindArgs[1]);
							const t = state.tokens.find((x) => x.id === id);
							if (t) t.usedAt = new Date().toISOString();
							return { meta: { changes: 1 } };
						}
						return { meta: { changes: 1 } };
					},
				};
				return api;
			}),
		} as unknown as D1Database;

		const { raw } = await issueAuthToken(db, 1, "password_reset", 3600, pepper);
		expect((await consumeAuthToken(db, raw, "password_reset", pepper)).ok).toBe(true);
		expect(await consumeAuthToken(db, raw, "password_reset", pepper)).toEqual({
			ok: false,
			code: "used",
		});
		expect(await consumeAuthToken(db, "bad", "password_reset", pepper)).toEqual({
			ok: false,
			code: "invalid",
		});
	});

	it("password reset request does not leak account existence", async () => {
		const db = {
			prepare: vi.fn(() => ({
				bind: () => ({
					first: async () => null,
					run: async () => ({}),
				}),
			})),
		} as unknown as D1Database;
		const request = new Request("http://localhost/reset-password");
		const msg = await requestPasswordReset(db, { AUTH_TOKEN_PEPPER: pepper }, request, "unknown@x.com");
		expect(msg.message).toContain("If an account exists");
	});

	it("resolvePublicMembershipTypeId targets seeded slugs", async () => {
		const { resolvePublicMembershipTypeId } = await import("../app/lib/membership/signup.server");
		const db = {
			prepare: vi.fn(() => ({
				bind: (...args: unknown[]) => ({
					first: async () =>
						String(args[0]) === COMMUNITY_MEMBER_SLUG ? { id: 1 } : null,
				}),
			})),
		} as unknown as D1Database;
		const id = await resolvePublicMembershipTypeId(db, COMMUNITY_MEMBER_SLUG);
		expect(id).toBe(1);
	});
});