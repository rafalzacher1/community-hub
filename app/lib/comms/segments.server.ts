import { MARKETING_CONSENT_PURPOSE } from "../consents.server";
import { parseSegmentRules, rulesJson, type SegmentRules } from "./segments.types";

export type SegmentRecord = {
	id: number;
	name: string;
	rules: SegmentRules;
	createdBy: number | null;
	createdAt: string;
	updatedAt: string;
};

function rowToSegment(row: Record<string, unknown>): SegmentRecord {
	return {
		id: Number(row.id),
		name: String(row.name),
		rules: parseSegmentRules(String(row.rules_json ?? "{}")),
		createdBy: row.created_by != null ? Number(row.created_by) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
	};
}

export async function listSegments(db: D1Database): Promise<SegmentRecord[]> {
	const res = await db
		.prepare(`SELECT * FROM segments ORDER BY name ASC, id ASC`)
		.all<Record<string, unknown>>();
	return (res.results ?? []).map(rowToSegment);
}

export async function getSegment(db: D1Database, id: number): Promise<SegmentRecord | null> {
	const row = await db
		.prepare(`SELECT * FROM segments WHERE id = ? LIMIT 1`)
		.bind(id)
		.first<Record<string, unknown>>();
	return row ? rowToSegment(row) : null;
}

export async function createSegment(
	db: D1Database,
	name: string,
	rules: SegmentRules,
	createdBy: number,
): Promise<number> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(
			`INSERT INTO segments (name, rules_json, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
		)
		.bind(name.trim(), rulesJson(rules), createdBy, now, now)
		.run();
	return Number(res.meta.last_row_id);
}

export async function updateSegment(
	db: D1Database,
	id: number,
	name: string,
	rules: SegmentRules,
): Promise<boolean> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(`UPDATE segments SET name = ?, rules_json = ?, updated_at = ? WHERE id = ?`)
		.bind(name.trim(), rulesJson(rules), now, id)
		.run();
	return (res.meta.changes ?? 0) > 0;
}

export async function deleteSegment(db: D1Database, id: number): Promise<boolean> {
	const res = await db.prepare(`DELETE FROM segments WHERE id = ?`).bind(id).run();
	return (res.meta.changes ?? 0) > 0;
}

type SegmentSqlParts = { from: string; where: string; binds: unknown[] };

function buildMemberSegmentSql(rules: SegmentRules): SegmentSqlParts {
	const binds: unknown[] = [];
	const where: string[] = [
		`(
      SELECT c.granted FROM consents c
      WHERE c.member_id = m.id AND c.purpose = ?
      ORDER BY c.at DESC LIMIT 1
    ) = 1`,
	];
	binds.push(MARKETING_CONSENT_PURPOSE);

	if (rules.membershipTypeIds?.length) {
		const placeholders = rules.membershipTypeIds.map(() => "?").join(",");
		where.push(
			`EXISTS (
        SELECT 1 FROM memberships ms
        WHERE ms.member_id = m.id AND ms.ended_at IS NULL
          AND ms.type_id IN (${placeholders})
          AND ms.status IN (${(rules.membershipStatuses?.length
						? rules.membershipStatuses
						: ["active"]
					)
						.map(() => "?")
						.join(",")})
      )`,
		);
		binds.push(...rules.membershipTypeIds);
		binds.push(...(rules.membershipStatuses?.length ? rules.membershipStatuses : ["active"]));
	} else if (rules.membershipStatuses?.length) {
		const placeholders = rules.membershipStatuses.map(() => "?").join(",");
		where.push(
			`EXISTS (
        SELECT 1 FROM memberships ms
        WHERE ms.member_id = m.id AND ms.ended_at IS NULL AND ms.status IN (${placeholders})
      )`,
		);
		binds.push(...rules.membershipStatuses);
	}

	if (rules.groupIds?.length) {
		const placeholders = rules.groupIds.map(() => "?").join(",");
		where.push(
			`EXISTS (
        SELECT 1 FROM group_members gm
        WHERE gm.member_id = m.id AND gm.status = 'active' AND gm.group_id IN (${placeholders})
      )`,
		);
		binds.push(...rules.groupIds);
	}

	if (rules.joinedAfter) {
		where.push(`m.created_at >= ?`);
		binds.push(rules.joinedAfter);
	}
	if (rules.joinedBefore) {
		where.push(`m.created_at <= ?`);
		binds.push(rules.joinedBefore);
	}

	for (const cf of rules.customFields ?? []) {
		where.push(
			`EXISTS (
        SELECT 1 FROM custom_field_values cfv
        WHERE cfv.entity_type = 'member' AND cfv.entity_id = m.id
          AND cfv.field_id = ? AND cfv.value = ?
      )`,
		);
		binds.push(cf.fieldId, cf.value);
	}

	where.push(
		`LOWER(m.email) NOT IN (SELECT email FROM email_suppressions)`,
	);

	return {
		from: "members m",
		where: where.join(" AND "),
		binds,
	};
}

/**
 * Recipient count for campaign preview / M9 part 2 delivery (marketing opt-in only).
 */
export async function countSegmentRecipients(
	db: D1Database,
	rules: SegmentRules,
): Promise<{ members: number; subscribers: number; total: number }> {
	const { from, where, binds } = buildMemberSegmentSql(rules);
	const memberRow = await db
		.prepare(`SELECT COUNT(*) AS c FROM ${from} WHERE ${where}`)
		.bind(...binds)
		.first<{ c: number }>();
	const members = Number(memberRow?.c ?? 0);

	let subscribers = 0;
	if (rules.includeNewsletterSubscribers) {
		const subRow = await db
			.prepare(
				`SELECT COUNT(*) AS c FROM subscribers s
         WHERE s.confirmed_at IS NOT NULL AND s.unsubscribed_at IS NULL
           AND LOWER(s.email) NOT IN (SELECT email FROM email_suppressions)
           AND s.email NOT IN (
             SELECT LOWER(m.email) FROM members m WHERE ${where}
           )`,
			)
			.bind(...binds)
			.first<{ c: number }>();
		subscribers = Number(subRow?.c ?? 0);
	}

	return { members, subscribers, total: members + subscribers };
}

/** Used by M9 part 2: same filters, returns member ids with marketing consent. */
export async function listSegmentMemberIds(
	db: D1Database,
	rules: SegmentRules,
): Promise<number[]> {
	const { from, where, binds } = buildMemberSegmentSql(rules);
	const res = await db
		.prepare(`SELECT m.id AS id FROM ${from} WHERE ${where}`)
		.bind(...binds)
		.all<{ id: number }>();
	return (res.results ?? []).map((r) => Number(r.id));
}

/** Same filters as countSegmentRecipients (newsletter list minus overlapping members). */
export async function listSegmentSubscriberIds(
	db: D1Database,
	rules: SegmentRules,
): Promise<number[]> {
	if (!rules.includeNewsletterSubscribers) return [];
	const { where, binds } = buildMemberSegmentSql(rules);
	const res = await db
		.prepare(
			`SELECT s.id AS id FROM subscribers s
       WHERE s.confirmed_at IS NOT NULL AND s.unsubscribed_at IS NULL
         AND LOWER(s.email) NOT IN (SELECT email FROM email_suppressions)
         AND s.email NOT IN (
           SELECT LOWER(m.email) FROM members m WHERE ${where}
         )`,
		)
		.bind(...binds)
		.all<{ id: number }>();
	return (res.results ?? []).map((r) => Number(r.id));
}