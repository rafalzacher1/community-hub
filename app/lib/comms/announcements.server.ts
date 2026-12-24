import type { PermissionUser } from "../permissions";
import { can } from "../permissions";
import { renderForumMarkdown } from "../forum/sanitize.server";
import {
	audienceJson,
	parseAnnouncementAudience,
	type AnnouncementAudience,
	type AnnouncementRecord,
} from "./announcements.types";

export type AnnouncementViewerContext = {
	permissionUser: PermissionUser | null;
	membershipTypeId: number | null;
	memberGroupIds: string[];
	membershipActive: boolean;
};

export function assertCanManageAnnouncementAudience(
	user: PermissionUser,
	audience: AnnouncementAudience,
): boolean {
	if (audience.type === "group") {
		return can(user, "create_announcement", {
			groupId: String(audience.groupId),
		});
	}
	return user.site_role === "site_admin" && can(user, "create_announcement");
}

export function announcementMatchesViewer(
	audience: AnnouncementAudience,
	viewer: AnnouncementViewerContext,
	scope: "public" | "dashboard",
): boolean {
	if (scope === "public") {
		return audience.type === "public";
	}
	if (!viewer.permissionUser || !viewer.membershipActive) return false;
	if (audience.type === "public") return true;
	if (audience.type === "all_members") return true;
	if (audience.type === "membership_tier") {
		return viewer.membershipTypeId === audience.membershipTypeId;
	}
	if (audience.type === "group") {
		return viewer.memberGroupIds.includes(String(audience.groupId));
	}
	return false;
}

function rowToRecord(row: Record<string, unknown>, bodyHtml: string): AnnouncementRecord {
	const audience =
		parseAnnouncementAudience(String(row.audience_json ?? "{}")) ?? { type: "public" };
	return {
		id: Number(row.id),
		title: String(row.title),
		bodyMd: String(row.body_md),
		bodyHtml,
		audience,
		pinned: Boolean(Number(row.pinned ?? 0)),
		publishedAt: row.published_at != null ? String(row.published_at) : null,
		expiresAt: row.expires_at != null ? String(row.expires_at) : null,
		createdBy: row.created_by != null ? Number(row.created_by) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
	};
}

const ACTIVE_SQL = `published_at IS NOT NULL AND published_at <= ?
  AND (expires_at IS NULL OR expires_at > ?)`;

export async function listActiveAnnouncements(
	db: D1Database,
	viewer: AnnouncementViewerContext,
	scope: "public" | "dashboard",
): Promise<AnnouncementRecord[]> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(
			`SELECT * FROM announcements WHERE ${ACTIVE_SQL}
       ORDER BY pinned DESC, published_at DESC, id DESC`,
		)
		.bind(now, now)
		.all<Record<string, unknown>>();
	const out: AnnouncementRecord[] = [];
	for (const row of res.results ?? []) {
		const audience =
			parseAnnouncementAudience(String(row.audience_json ?? "{}")) ?? { type: "public" };
		if (!announcementMatchesViewer(audience, viewer, scope)) continue;
		const bodyHtml = renderForumMarkdown(String(row.body_md ?? ""));
		out.push(rowToRecord(row, bodyHtml));
	}
	return out;
}

export async function listAnnouncementsForAdmin(
	db: D1Database,
): Promise<AnnouncementRecord[]> {
	const res = await db
		.prepare(`SELECT * FROM announcements ORDER BY updated_at DESC, id DESC`)
		.all<Record<string, unknown>>();
	return (res.results ?? []).map((row) =>
		rowToRecord(row, renderForumMarkdown(String(row.body_md ?? ""))),
	);
}

export type AnnouncementUpsertInput = {
	title: string;
	bodyMd: string;
	audience: AnnouncementAudience;
	pinned?: boolean;
	publishedAt?: string | null;
	expiresAt?: string | null;
};

export async function createAnnouncement(
	db: D1Database,
	input: AnnouncementUpsertInput,
	createdBy: number,
): Promise<number> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(
			`INSERT INTO announcements
       (title, body_md, audience_json, pinned, published_at, expires_at, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			input.title.trim(),
			input.bodyMd,
			audienceJson(input.audience),
			input.pinned ? 1 : 0,
			input.publishedAt ?? null,
			input.expiresAt ?? null,
			createdBy,
			now,
			now,
		)
		.run();
	return Number(res.meta.last_row_id);
}

export async function updateAnnouncement(
	db: D1Database,
	id: number,
	input: AnnouncementUpsertInput,
): Promise<boolean> {
	const now = new Date().toISOString();
	const res = await db
		.prepare(
			`UPDATE announcements SET title = ?, body_md = ?, audience_json = ?, pinned = ?,
       published_at = ?, expires_at = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(
			input.title.trim(),
			input.bodyMd,
			audienceJson(input.audience),
			input.pinned ? 1 : 0,
			input.publishedAt ?? null,
			input.expiresAt ?? null,
			now,
			id,
		)
		.run();
	return (res.meta.changes ?? 0) > 0;
}

export async function deleteAnnouncement(db: D1Database, id: number): Promise<boolean> {
	const res = await db.prepare(`DELETE FROM announcements WHERE id = ?`).bind(id).run();
	return (res.meta.changes ?? 0) > 0;
}

export async function getAnnouncementById(
	db: D1Database,
	id: number,
): Promise<AnnouncementRecord | null> {
	const row = await db
		.prepare(`SELECT * FROM announcements WHERE id = ? LIMIT 1`)
		.bind(id)
		.first<Record<string, unknown>>();
	if (!row) return null;
	return rowToRecord(row, renderForumMarkdown(String(row.body_md ?? "")));
}

export async function loadAnnouncementViewerContext(
	db: D1Database,
	permissionUser: PermissionUser | null,
): Promise<AnnouncementViewerContext> {
	if (!permissionUser) {
		return {
			permissionUser: null,
			membershipTypeId: null,
			memberGroupIds: [],
			membershipActive: false,
		};
	}
	const active =
		permissionUser.site_role === "site_admin" ||
		permissionUser.membership_status === "active";
	let membershipTypeId: number | null = null;
	if (active && permissionUser.membership_status === "active") {
		const mt = await db
			.prepare(
				`SELECT ms.type_id AS typeId FROM memberships ms
         WHERE ms.member_id = ? AND ms.ended_at IS NULL AND ms.status = 'active'
         ORDER BY ms.id DESC LIMIT 1`,
			)
			.bind(permissionUser.id)
			.first<{ typeId: number }>();
		if (mt?.typeId != null) membershipTypeId = Number(mt.typeId);
	}
	const groups = await db
		.prepare(
			`SELECT CAST(group_id AS TEXT) AS gid FROM group_members
       WHERE member_id = ? AND status = 'active'`,
		)
		.bind(permissionUser.id)
		.all<{ gid: string }>();
	return {
		permissionUser,
		membershipTypeId,
		memberGroupIds: (groups.results ?? []).map((r) => String(r.gid)),
		membershipActive: active,
	};
}