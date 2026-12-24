import { getSegment } from "../comms/segments.server";
import { listSegmentMemberIds } from "../comms/segments.server";

export type AdminDirectorySort = "name" | "email" | "created_at" | "expires_at";

export type AdminDirectoryQuery = {
	q?: string;
	membershipTypeId?: number;
	membershipStatus?: string;
	groupId?: number;
	expiringWithinDays?: number;
	lapsedOnly?: boolean;
	customFieldId?: number;
	customFieldValue?: string;
	segmentId?: number;
	sort?: AdminDirectorySort;
	sortDir?: "asc" | "desc";
	page?: number;
	pageSize?: number;
};

export type AdminDirectoryRow = {
	id: number;
	email: string;
	firstName: string | null;
	lastName: string | null;
	membershipStatus: string | null;
	membershipTypeName: string | null;
	expiresAt: string | null;
	createdAt: string;
};

export type AdminDirectoryResult = {
	items: AdminDirectoryRow[];
	total: number;
	page: number;
	pageSize: number;
};

const MAX_PAGE_SIZE = 100;

function clampPage(input: AdminDirectoryQuery): {
	page: number;
	pageSize: number;
	offset: number;
} {
	const page = Math.max(1, Number(input.page ?? 1));
	const pageSize = Math.min(
		MAX_PAGE_SIZE,
		Math.max(1, Number(input.pageSize ?? 25)),
	);
	return { page, pageSize, offset: (page - 1) * pageSize };
}

export async function resolveAdminDirectoryMemberIds(
	db: D1Database,
	query: AdminDirectoryQuery,
): Promise<number[] | null> {
	if (query.segmentId != null && Number.isInteger(query.segmentId)) {
		const seg = await getSegment(db, query.segmentId);
		if (!seg) return [];
		return listSegmentMemberIds(db, seg.rules);
	}
	return null;
}

export async function searchAdminDirectory(
	db: D1Database,
	query: AdminDirectoryQuery,
): Promise<AdminDirectoryResult> {
	const { page, pageSize, offset } = clampPage(query);
	const segmentIds = await resolveAdminDirectoryMemberIds(db, query);

	const where: string[] = [`m.deleted_at IS NULL`];
	const binds: unknown[] = [];

	if (segmentIds != null) {
		if (segmentIds.length === 0) {
			return { items: [], total: 0, page, pageSize };
		}
		const placeholders = segmentIds.map(() => "?").join(",");
		where.push(`m.id IN (${placeholders})`);
		binds.push(...segmentIds);
	}

	const q = query.q?.trim();
	if (q) {
		where.push(
			`(LOWER(m.email) LIKE ? OR LOWER(COALESCE(m.first_name, '')) LIKE ? OR LOWER(COALESCE(m.last_name, '')) LIKE ? OR LOWER(COALESCE(m.display_name, '')) LIKE ?)`,
		);
		const like = `%${q.toLowerCase()}%`;
		binds.push(like, like, like, like);
	}

	if (query.membershipTypeId != null && Number.isInteger(query.membershipTypeId)) {
		where.push(
			`EXISTS (SELECT 1 FROM memberships ms WHERE ms.member_id = m.id AND ms.ended_at IS NULL AND ms.type_id = ?)`,
		);
		binds.push(query.membershipTypeId);
	}

	if (query.membershipStatus?.trim()) {
		where.push(
			`EXISTS (SELECT 1 FROM memberships ms WHERE ms.member_id = m.id AND ms.ended_at IS NULL AND ms.status = ?)`,
		);
		binds.push(query.membershipStatus.trim());
	}

	if (query.lapsedOnly) {
		where.push(
			`EXISTS (SELECT 1 FROM memberships ms WHERE ms.member_id = m.id AND ms.ended_at IS NULL AND ms.status = 'lapsed')`,
		);
	}

	if (query.groupId != null && Number.isInteger(query.groupId)) {
		where.push(
			`EXISTS (SELECT 1 FROM group_members gm WHERE gm.member_id = m.id AND gm.status = 'active' AND gm.group_id = ?)`,
		);
		binds.push(query.groupId);
	}

	if (
		query.expiringWithinDays != null &&
		Number.isInteger(query.expiringWithinDays) &&
		query.expiringWithinDays >= 0
	) {
		const until = new Date();
		until.setUTCDate(until.getUTCDate() + query.expiringWithinDays);
		const untilIso = until.toISOString();
		where.push(
			`EXISTS (SELECT 1 FROM memberships ms WHERE ms.member_id = m.id AND ms.ended_at IS NULL
        AND ms.status = 'active' AND ms.expires_at IS NOT NULL
        AND ms.expires_at <= ? AND ms.expires_at >= ?)`,
		);
		binds.push(untilIso, new Date().toISOString());
	}

	if (
		query.customFieldId != null &&
		Number.isInteger(query.customFieldId) &&
		query.customFieldValue != null
	) {
		where.push(
			`EXISTS (SELECT 1 FROM custom_field_values cfv WHERE cfv.entity_type = 'member' AND cfv.entity_id = m.id
        AND cfv.field_id = ? AND cfv.value = ?)`,
		);
		binds.push(query.customFieldId, String(query.customFieldValue));
	}

	const whereSql = where.join(" AND ");

	const countRow = await db
		.prepare(`SELECT COUNT(*) AS c FROM members m WHERE ${whereSql}`)
		.bind(...binds)
		.first<{ c: number }>();
	const total = Number(countRow?.c ?? 0);

	const sort = query.sort ?? "name";
	const dir = query.sortDir === "desc" ? "DESC" : "ASC";
	let orderBy = "m.created_at DESC";
	switch (sort) {
		case "email":
			orderBy = `m.email ${dir}`;
			break;
		case "created_at":
			orderBy = `m.created_at ${dir}`;
			break;
		case "expires_at":
			orderBy =
				dir === "DESC"
					? `ms_exp.expires_at IS NULL, ms_exp.expires_at DESC`
					: `ms_exp.expires_at IS NULL, ms_exp.expires_at ASC`;
			break;
		case "name":
		default:
			orderBy = `COALESCE(m.last_name, '') ${dir}, COALESCE(m.first_name, '') ${dir}`;
			break;
	}

	const sql = `
    SELECT m.id, m.email, m.first_name, m.last_name, m.created_at,
      ms_cur.status AS membership_status,
      mt.name AS membership_type_name,
      ms_cur.expires_at AS expires_at
    FROM members m
    LEFT JOIN memberships ms_cur ON ms_cur.member_id = m.id AND ms_cur.ended_at IS NULL
    LEFT JOIN membership_types mt ON mt.id = ms_cur.type_id
    LEFT JOIN memberships ms_exp ON ms_exp.id = ms_cur.id
    WHERE ${whereSql}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?`;

	const res = await db
		.prepare(sql)
		.bind(...binds, pageSize, offset)
		.all<{
			id: number;
			email: string;
			first_name: string | null;
			last_name: string | null;
			created_at: string;
			membership_status: string | null;
			membership_type_name: string | null;
			expires_at: string | null;
		}>();

	const items: AdminDirectoryRow[] = (res.results ?? []).map((r) => ({
		id: Number(r.id),
		email: String(r.email),
		firstName: r.first_name != null ? String(r.first_name) : null,
		lastName: r.last_name != null ? String(r.last_name) : null,
		membershipStatus: r.membership_status != null ? String(r.membership_status) : null,
		membershipTypeName:
			r.membership_type_name != null ? String(r.membership_type_name) : null,
		expiresAt: r.expires_at != null ? String(r.expires_at) : null,
		createdAt: String(r.created_at),
	}));

	return { items, total, page, pageSize };
}

/** Resolve explicit id list or full directory filter to member ids (for bulk). */
export async function resolveBulkTargetMemberIds(
	db: D1Database,
	input: {
		memberIds?: number[];
		filter?: AdminDirectoryQuery;
	},
): Promise<number[]> {
	if (input.memberIds?.length) {
		return [...new Set(input.memberIds.filter((id) => Number.isInteger(id)))];
	}
	if (!input.filter) return [];
	const all: number[] = [];
	let page = 1;
	for (;;) {
		const pageResult = await searchAdminDirectory(db, {
			...input.filter,
			page,
			pageSize: MAX_PAGE_SIZE,
		});
		all.push(...pageResult.items.map((r) => r.id));
		if (page * pageResult.pageSize >= pageResult.total) break;
		page += 1;
	}
	return all;
}