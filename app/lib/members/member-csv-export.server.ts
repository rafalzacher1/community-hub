import { listMemberProfileFieldDefs } from "../custom-fields/defs.server";
import { loadMemberFieldValues } from "../custom-fields/values.server";
import { csvRow } from "../spreadsheet-csv.server";
import {
	resolveBulkTargetMemberIds,
	type AdminDirectoryQuery,
} from "./admin-directory.server";

/** Columns that must never appear in exports. */
export const MEMBER_EXPORT_FORBIDDEN_SUBSTRINGS = [
	"password",
	"password_hash",
	"token",
	"session",
	"reset",
	"secret",
	"hash",
] as const;

export const MEMBER_EXPORT_HEADERS = [
	"member_id",
	"email",
	"first_name",
	"last_name",
	"membership_type",
	"membership_status",
	"joined_at",
	"expires_at",
	"groups",
] as const;

function assertSafeExportHeader(header: string): void {
	const lower = header.toLowerCase();
	for (const bad of MEMBER_EXPORT_FORBIDDEN_SUBSTRINGS) {
		if (lower.includes(bad)) {
			throw new Error(`Refusing to export forbidden column: ${header}`);
		}
	}
}

export type MemberExportRow = {
	memberId: number;
	email: string;
	firstName: string;
	lastName: string;
	membershipType: string;
	membershipStatus: string;
	joinedAt: string;
	expiresAt: string;
	groups: string;
	custom: Record<string, string>;
};

export async function listMembersForExport(
	db: D1Database,
	query: AdminDirectoryQuery,
): Promise<number[]> {
	return resolveBulkTargetMemberIds(db, { filter: query });
}

export async function buildMemberExportCsv(
	db: D1Database,
	query: AdminDirectoryQuery,
): Promise<{ csv: string; rowCount: number; headers: string[] }> {
	const memberIds = await listMembersForExport(db, query);
	const customDefs = await listMemberProfileFieldDefs(db);
	const customHeaders = customDefs.map((d) => `custom_${d.key}`);
	for (const h of [...MEMBER_EXPORT_HEADERS, ...customHeaders]) {
		assertSafeExportHeader(h);
	}
	const headers = [...MEMBER_EXPORT_HEADERS, ...customHeaders];
	const lines = [csvRow([...headers])];

	for (const memberId of memberIds) {
		const m = await db
			.prepare(
				`SELECT m.id, m.email, m.first_name, m.last_name,
          mt.name AS type_name, ms.status AS ms_status, ms.joined_at, ms.expires_at
         FROM members m
         LEFT JOIN memberships ms ON ms.member_id = m.id AND ms.ended_at IS NULL
         LEFT JOIN membership_types mt ON mt.id = ms.type_id
         WHERE m.id = ? AND m.deleted_at IS NULL`,
			)
			.bind(memberId)
			.first<{
				id: number;
				email: string;
				first_name: string | null;
				last_name: string | null;
				type_name: string | null;
				ms_status: string | null;
				joined_at: string | null;
				expires_at: string | null;
			}>();
		if (!m) continue;

		const groups = await db
			.prepare(
				`SELECT g.slug FROM groups g
         JOIN group_members gm ON gm.group_id = g.id
         WHERE gm.member_id = ? AND gm.status = 'active'
         ORDER BY g.slug`,
			)
			.bind(memberId)
			.all<{ slug: string }>();
		const groupList = (groups.results ?? []).map((r) => r.slug).join(";");

		const custom = await loadMemberFieldValues(db, memberId, customDefs);
		const cells = [
			String(m.id),
			String(m.email),
			m.first_name != null ? String(m.first_name) : "",
			m.last_name != null ? String(m.last_name) : "",
			m.type_name != null ? String(m.type_name) : "",
			m.ms_status != null ? String(m.ms_status) : "",
			m.joined_at != null ? String(m.joined_at) : "",
			m.expires_at != null ? String(m.expires_at) : "",
			groupList,
			...customDefs.map((d) => custom[d.key] ?? ""),
		];
		lines.push(csvRow(cells));
	}

	const csv = `${lines.join("\n")}\n`;
	const joined = csv.toLowerCase();
	for (const bad of ["$2a$", "$2b$", "$2y$", "password_hash", "reset_token", "session_token"]) {
		if (joined.includes(bad)) {
			throw new Error(`Export leaked forbidden content matching ${bad}`);
		}
	}
	return { csv, rowCount: memberIds.length, headers: [...headers] };
}