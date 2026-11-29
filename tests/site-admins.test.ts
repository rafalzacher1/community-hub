import { describe, it, expect, vi, beforeEach } from "vitest";
import * as audit from "../app/lib/audit.server";
import { demoteFromSiteAdmin, promoteToSiteAdmin } from "../app/lib/site-admins.server";
import { buildPermissionUser } from "../app/lib/permissions.server";
import { can } from "../app/lib/permissions";
import type { User } from "../app/lib/db.server";

function mockDb(state: {
	siteAdmins: number;
	rows: Record<number, { site_role: string }>;
}) {
	const db = {
		prepare: vi.fn((sql: string) => {
			let bindArgs: unknown[] = [];
			const api = {
				bind: (...args: unknown[]) => {
					bindArgs = args;
					return api;
				},
				first: async () => {
					if (sql.includes("COUNT(*)") && sql.includes("site_admin")) {
						return { n: state.siteAdmins };
					}
					if (sql.includes("SELECT site_role FROM members")) {
						const id = Number(bindArgs[0]);
						const row = state.rows[id];
						return row ? { site_role: row.site_role } : null;
					}
					if (sql.includes("FROM members WHERE id")) {
						const id = Number(bindArgs[0]);
						const row = state.rows[id];
						if (!row) return null;
						return {
							id,
							email: "u@example.com",
							first_name: "Test",
							last_name: "User",
							site_role: row.site_role,
							account_status: "active",
							deleted_at: null,
							directory_visibility: "members",
						};
					}
					return null;
				},
				run: async () => {
					if (sql.includes("UPDATE members SET site_role")) {
						const id = Number(bindArgs[2]);
						const role = String(bindArgs[0]);
						if (state.rows[id]) {
							if (state.rows[id].site_role === "site_admin" && role === "member") {
								state.siteAdmins = Math.max(0, state.siteAdmins - 1);
							}
							state.rows[id].site_role = role;
						}
						return { meta: { changes: 1 } };
					}
					return { meta: { changes: 1 } };
				},
			};
			return api;
		}),
	} as unknown as D1Database;
	return db;
}

describe("site admin promote/demote", () => {
	const request = new Request("http://localhost/dashboard/admins", { method: "POST" });
	const env = { AUDIT_IP_HASH_SECRET: "test-secret" };

	beforeEach(() => {
		vi.spyOn(audit, "writeAuditFromRequest").mockResolvedValue(undefined);
	});

	it("promote writes audit and updates role", async () => {
		const state = { siteAdmins: 1, rows: { 2: { site_role: "member" } } };
		const db = mockDb(state);
		const result = await promoteToSiteAdmin(db, request, 1, 2, env);
		expect(result).toEqual({ ok: true });
		expect(audit.writeAuditFromRequest).toHaveBeenCalledWith(
			db,
			request,
			expect.objectContaining({ action: audit.AuditAction.MEMBER_ROLE_CHANGED, entityId: 2 }),
			env,
		);
	});

	it("demote blocks last site admin", async () => {
		const state = { siteAdmins: 1, rows: { 1: { site_role: "site_admin" } } };
		const db = mockDb(state);
		const result = await demoteFromSiteAdmin(db, request, 1, 1, env);
		expect(result).toEqual({ ok: false, code: "last_admin" });
	});

	it("demote allows when another admin exists", async () => {
		const state = {
			siteAdmins: 2,
			rows: { 1: { site_role: "site_admin" }, 2: { site_role: "site_admin" } },
		};
		const db = mockDb(state);
		const result = await demoteFromSiteAdmin(db, request, 1, 2, env);
		expect(result).toEqual({ ok: true });
	});

	it("non-site-admin cannot pass site_admin_operations via can()", async () => {
		const member: User = {
			id: 5,
			email: "m@example.com",
			password: "x",
			membership: "Member",
			siteRole: "member",
			firstName: "M",
			lastName: "User",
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
		const perm = await buildPermissionUser(
			{ prepare: () => ({ bind: () => ({ first: async () => null, all: async () => ({ results: [] }) }) }) } as unknown as D1Database,
			member,
		);
		expect(can(perm, "site_admin_operations")).toBe(false);
	});
});