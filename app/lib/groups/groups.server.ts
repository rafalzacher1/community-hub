import { utcIso } from "../membership/dates.server";
import type {
	GroupJoinPolicy,
	GroupKind,
	GroupRow,
	GroupUpsertInput,
	GroupVisibility,
} from "./types";
import { GROUP_JOIN_POLICIES, GROUP_KINDS, GROUP_VISIBILITIES } from "./types";

function mapGroupRow(
	row: Record<string, unknown>,
	typeIds: number[],
): GroupRow {
	const kind = String(row.kind);
	const visibility = String(row.visibility);
	return {
		id: Number(row.id),
		name: String(row.name),
		slug: String(row.slug),
		kind: (GROUP_KINDS.includes(kind as GroupKind) ? kind : "group") as GroupKind,
		description: row.description != null ? String(row.description) : null,
		visibility: (GROUP_VISIBILITIES.includes(visibility as GroupVisibility)
			? visibility
			: "members") as GroupVisibility,
		joinPolicy: String(row.join_policy) as GroupJoinPolicy,
		parentGroupId:
			row.parent_group_id != null ? Number(row.parent_group_id) : null,
		forumEnabled: Boolean(Number(row.forum_enabled ?? 1)),
		archivedAt: row.archived_at != null ? String(row.archived_at) : null,
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
		membershipTypeIds: typeIds,
	};
}

export function slugifyGroupName(name: string): string {
	return name
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 80);
}

async function loadTypeIdsForGroup(
	db: D1Database,
	groupId: number,
): Promise<number[]> {
	const { results } = await db
		.prepare(
			"SELECT membership_type_id FROM group_type_rules WHERE group_id = ?",
		)
		.bind(groupId)
		.all<{ membership_type_id: number }>();
	return (results ?? []).map((r) => Number(r.membership_type_id));
}

async function replaceTypeRules(
	db: D1Database,
	groupId: number,
	membershipTypeIds: number[],
): Promise<void> {
	await db
		.prepare("DELETE FROM group_type_rules WHERE group_id = ?")
		.bind(groupId)
		.run();
	for (const typeId of membershipTypeIds) {
		await db
			.prepare(
				"INSERT INTO group_type_rules (group_id, membership_type_id) VALUES (?, ?)",
			)
			.bind(groupId, typeId)
			.run();
	}
}

function validateUpsert(input: GroupUpsertInput): string | null {
	if (!input.name.trim()) return "Name is required.";
	if (!GROUP_KINDS.includes(input.kind)) return "Invalid group kind.";
	if (!GROUP_VISIBILITIES.includes(input.visibility)) return "Invalid visibility.";
	if (!GROUP_JOIN_POLICIES.includes(input.joinPolicy)) return "Invalid join policy.";
	return null;
}

export async function getGroupById(
	db: D1Database,
	id: number,
): Promise<GroupRow | null> {
	const row = await db
		.prepare(
			`SELECT id, name, slug, kind, description, visibility, join_policy, parent_group_id,
              forum_enabled, archived_at, created_at, updated_at FROM groups WHERE id = ?`,
		)
		.bind(id)
		.first<Record<string, unknown>>();
	if (!row) return null;
	const typeIds = await loadTypeIdsForGroup(db, id);
	return mapGroupRow(row, typeIds);
}

export async function getGroupBySlug(
	db: D1Database,
	slug: string,
): Promise<GroupRow | null> {
	const row = await db
		.prepare(
			`SELECT id, name, slug, kind, description, visibility, join_policy, parent_group_id,
              forum_enabled, archived_at, created_at, updated_at FROM groups WHERE slug = ?`,
		)
		.bind(slug)
		.first<Record<string, unknown>>();
	if (!row) return null;
	const id = Number(row.id);
	const typeIds = await loadTypeIdsForGroup(db, id);
	return mapGroupRow(row, typeIds);
}

export async function listAllGroupsForAdmin(db: D1Database): Promise<GroupRow[]> {
	const { results } = await db
		.prepare(
			`SELECT id, name, slug, kind, description, visibility, join_policy, parent_group_id,
              forum_enabled, archived_at, created_at, updated_at
       FROM groups ORDER BY archived_at IS NOT NULL, name`,
		)
		.all<Record<string, unknown>>();
	const rows: GroupRow[] = [];
	for (const row of results ?? []) {
		const typeIds = await loadTypeIdsForGroup(db, Number(row.id));
		rows.push(mapGroupRow(row, typeIds));
	}
	return rows;
}

export async function createGroup(
	db: D1Database,
	input: GroupUpsertInput,
): Promise<{ ok: true; group: GroupRow } | { ok: false; error: string }> {
	const err = validateUpsert(input);
	if (err) return { ok: false, error: err };
	const slug = (input.slug?.trim() || slugifyGroupName(input.name)) || "group";
	const now = utcIso(new Date());
	const result = await db
		.prepare(
			`INSERT INTO groups (name, slug, kind, description, visibility, join_policy, parent_group_id, forum_enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			input.name.trim(),
			slug,
			input.kind,
			input.description?.trim() ?? null,
			input.visibility,
			input.joinPolicy,
			input.parentGroupId ?? null,
			input.forumEnabled === false ? 0 : 1,
			now,
			now,
		)
		.run();
	const id = Number(result.meta.last_row_id);
	if (!Number.isInteger(id)) return { ok: false, error: "Failed to create group." };
	await replaceTypeRules(db, id, input.membershipTypeIds ?? []);
	const group = await getGroupById(db, id);
	if (!group) return { ok: false, error: "Failed to load created group." };
	return { ok: true, group };
}

export async function updateGroup(
	db: D1Database,
	groupId: number,
	input: GroupUpsertInput,
): Promise<{ ok: true; group: GroupRow } | { ok: false; error: string }> {
	const existing = await getGroupById(db, groupId);
	if (!existing) return { ok: false, error: "Group not found." };
	const err = validateUpsert(input);
	if (err) return { ok: false, error: err };
	const slug = input.slug?.trim() || existing.slug;
	const now = utcIso(new Date());
	await db
		.prepare(
			`UPDATE groups SET name = ?, slug = ?, kind = ?, description = ?, visibility = ?, join_policy = ?,
         parent_group_id = ?, forum_enabled = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(
			input.name.trim(),
			slug,
			input.kind,
			input.description?.trim() ?? null,
			input.visibility,
			input.joinPolicy,
			input.parentGroupId ?? null,
			input.forumEnabled === false ? 0 : 1,
			now,
			groupId,
		)
		.run();
	await replaceTypeRules(db, groupId, input.membershipTypeIds ?? []);
	const group = await getGroupById(db, groupId);
	if (!group) return { ok: false, error: "Failed to load group." };
	return { ok: true, group };
}

export async function archiveGroup(
	db: D1Database,
	groupId: number,
): Promise<{ ok: true; group: GroupRow } | { ok: false; error: string }> {
	const existing = await getGroupById(db, groupId);
	if (!existing) return { ok: false, error: "Group not found." };
	const now = utcIso(new Date());
	await db
		.prepare("UPDATE groups SET archived_at = ?, updated_at = ? WHERE id = ?")
		.bind(now, now, groupId)
		.run();
	const group = await getGroupById(db, groupId);
	if (!group) return { ok: false, error: "Failed to load group." };
	return { ok: true, group };
}

export function groupAuditSnapshot(group: GroupRow): Record<string, unknown> {
	return {
		id: group.id,
		name: group.name,
		slug: group.slug,
		kind: group.kind,
		visibility: group.visibility,
		joinPolicy: group.joinPolicy,
		parentGroupId: group.parentGroupId,
		archivedAt: group.archivedAt,
		membershipTypeIds: group.membershipTypeIds,
	};
}