import { utcIso } from "../membership/dates.server";
import { can, type PermissionUser } from "../permissions";
import { buildGroupResource, memberMeetsGroupTierRules } from "./access.server";
import { getGroupById } from "./groups.server";
import type { GroupRow } from "./types";
import type { GroupMemberRole, GroupMemberRow, GroupMemberStatus } from "./types";

export type GroupActionResult =
	| { ok: true; member?: GroupMemberRow }
	| { ok: false; error: string; code?: string };

function mapMember(row: Record<string, unknown>): GroupMemberRow {
	return {
		id: Number(row.id),
		groupId: Number(row.group_id),
		memberId: Number(row.member_id),
		role: String(row.role) as GroupMemberRole,
		status: String(row.status) as GroupMemberStatus,
		joinedAt: row.joined_at != null ? String(row.joined_at) : null,
		email: row.email != null ? String(row.email) : undefined,
		displayName: row.display_name != null ? String(row.display_name) : undefined,
	};
}

export async function getGroupMember(
	db: D1Database,
	groupId: number,
	memberId: number,
): Promise<GroupMemberRow | null> {
	const row = await db
		.prepare(
			`SELECT id, group_id, member_id, role, status, joined_at FROM group_members
       WHERE group_id = ? AND member_id = ?`,
		)
		.bind(groupId, memberId)
		.first<Record<string, unknown>>();
	return row ? mapMember(row) : null;
}

export async function listGroupMembers(
	db: D1Database,
	groupId: number,
): Promise<GroupMemberRow[]> {
	const { results } = await db
		.prepare(
			`SELECT gm.id, gm.group_id, gm.member_id, gm.role, gm.status, gm.joined_at,
              m.email, COALESCE(NULLIF(m.display_name,''), m.email) AS display_name
       FROM group_members gm
       JOIN members m ON m.id = gm.member_id
       WHERE gm.group_id = ?
       ORDER BY gm.status, gm.role DESC, m.display_name`,
		)
		.bind(groupId)
		.all<Record<string, unknown>>();
	return (results ?? []).map(mapMember);
}

export async function listMyGroups(
	db: D1Database,
	memberId: number,
): Promise<
	{
		group: GroupRow;
		membership: GroupMemberRow;
	}[]
> {
	const { results } = await db
		.prepare(
			`SELECT g.id FROM group_members gm
       JOIN groups g ON g.id = gm.group_id
       WHERE gm.member_id = ? AND g.archived_at IS NULL
       ORDER BY g.name`,
		)
		.bind(memberId)
		.all<{ id: number }>();
	const out: { group: GroupRow; membership: GroupMemberRow }[] = [];
	for (const row of results ?? []) {
		const group = await getGroupById(db, row.id);
		const membership = await getGroupMember(db, row.id, memberId);
		if (group && membership) out.push({ group, membership });
	}
	return out;
}

function assertManageGroup(
	user: PermissionUser,
	group: GroupRow,
	memberGroupIds: string[],
): boolean {
	return can(user, "manage_group_membership", {
		...buildGroupResource(group, {
			memberGroupIds,
			userTierTypeId: null,
		}),
	});
}

async function assertActiveMemberForJoin(
	db: D1Database,
	memberId: number,
): Promise<{ ok: true; typeId: number | null } | { ok: false; error: string }> {
	const row = await db
		.prepare(
			`SELECT status, type_id FROM memberships WHERE member_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1`,
		)
		.bind(memberId)
		.first<{ status: string; type_id: number }>();
	if (!row || row.status !== "active") {
		return { ok: false, error: "Active site membership is required." };
	}
	return { ok: true, typeId: row.type_id ?? null };
}

export async function joinOpenGroup(
	db: D1Database,
	groupId: number,
	memberId: number,
): Promise<GroupActionResult> {
	const group = await getGroupById(db, groupId);
	if (!group || group.archivedAt) return { ok: false, error: "Group not found." };
	if (group.joinPolicy !== "open") return { ok: false, error: "This group is not open to join." };
	const active = await assertActiveMemberForJoin(db, memberId);
	if (!active.ok) return active;
	if (!memberMeetsGroupTierRules(group, active.typeId)) {
		return { ok: false, error: "Your membership type does not qualify for this group." };
	}
	const existing = await getGroupMember(db, groupId, memberId);
	if (existing?.status === "active") return { ok: false, error: "Already a member." };
	const now = utcIso(new Date());
	if (existing) {
		await db
			.prepare(
				`UPDATE group_members SET status = 'active', role = 'member', joined_at = ?, updated_at = ? WHERE id = ?`,
			)
			.bind(now, now, existing.id)
			.run();
	} else {
		await db
			.prepare(
				`INSERT INTO group_members (group_id, member_id, role, status, joined_at, created_at, updated_at)
         VALUES (?, ?, 'member', 'active', ?, ?, ?)`,
			)
			.bind(groupId, memberId, now, now, now)
			.run();
	}
	const member = await getGroupMember(db, groupId, memberId);
	return { ok: true, member: member ?? undefined };
}

export async function requestToJoinGroup(
	db: D1Database,
	groupId: number,
	memberId: number,
): Promise<GroupActionResult> {
	const group = await getGroupById(db, groupId);
	if (!group || group.archivedAt) return { ok: false, error: "Group not found." };
	if (group.joinPolicy !== "request") {
		return { ok: false, error: "This group does not accept join requests." };
	}
	const active = await assertActiveMemberForJoin(db, memberId);
	if (!active.ok) return active;
	if (!memberMeetsGroupTierRules(group, active.typeId)) {
		return { ok: false, error: "Your membership type does not qualify for this group." };
	}
	const existing = await getGroupMember(db, groupId, memberId);
	if (existing?.status === "active") return { ok: false, error: "Already a member." };
	if (existing?.status === "requested") return { ok: false, error: "Request already pending." };
	const now = utcIso(new Date());
	if (existing) {
		await db
			.prepare(
				`UPDATE group_members SET status = 'requested', updated_at = ? WHERE id = ?`,
			)
			.bind(now, existing.id)
			.run();
	} else {
		await db
			.prepare(
				`INSERT INTO group_members (group_id, member_id, role, status, created_at, updated_at)
         VALUES (?, ?, 'member', 'requested', ?, ?)`,
			)
			.bind(groupId, memberId, now, now)
			.run();
	}
	const member = await getGroupMember(db, groupId, memberId);
	return { ok: true, member: member ?? undefined };
}

export async function approveJoinRequest(
	db: D1Database,
	groupId: number,
	targetMemberId: number,
): Promise<GroupActionResult> {
	const existing = await getGroupMember(db, groupId, targetMemberId);
	if (!existing || existing.status !== "requested") {
		return { ok: false, error: "No pending request for this member." };
	}
	const now = utcIso(new Date());
	await db
		.prepare(
			`UPDATE group_members SET status = 'active', joined_at = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(now, now, existing.id)
		.run();
	const member = await getGroupMember(db, groupId, targetMemberId);
	return { ok: true, member: member ?? undefined };
}

export async function rejectJoinRequest(
	db: D1Database,
	groupId: number,
	targetMemberId: number,
): Promise<GroupActionResult> {
	const existing = await getGroupMember(db, groupId, targetMemberId);
	if (!existing || existing.status !== "requested") {
		return { ok: false, error: "No pending request for this member." };
	}
	await db.prepare("DELETE FROM group_members WHERE id = ?").bind(existing.id).run();
	return { ok: true };
}

export async function inviteToGroup(
	db: D1Database,
	groupId: number,
	targetMemberId: number,
): Promise<GroupActionResult> {
	const group = await getGroupById(db, groupId);
	if (!group || group.archivedAt) return { ok: false, error: "Group not found." };
	const existing = await getGroupMember(db, groupId, targetMemberId);
	if (existing?.status === "active") return { ok: false, error: "Member is already active." };
	const now = utcIso(new Date());
	if (existing) {
		await db
			.prepare(
				`UPDATE group_members SET status = 'invited', role = 'member', updated_at = ? WHERE id = ?`,
			)
			.bind(now, existing.id)
			.run();
	} else {
		await db
			.prepare(
				`INSERT INTO group_members (group_id, member_id, role, status, created_at, updated_at)
         VALUES (?, ?, 'member', 'invited', ?, ?)`,
			)
			.bind(groupId, targetMemberId, now, now)
			.run();
	}
	const member = await getGroupMember(db, groupId, targetMemberId);
	return { ok: true, member: member ?? undefined };
}

export async function acceptGroupInvite(
	db: D1Database,
	groupId: number,
	memberId: number,
): Promise<GroupActionResult> {
	const group = await getGroupById(db, groupId);
	if (!group || group.archivedAt) return { ok: false, error: "Group not found." };
	const active = await assertActiveMemberForJoin(db, memberId);
	if (!active.ok) return active;
	if (!memberMeetsGroupTierRules(group, active.typeId)) {
		return { ok: false, error: "Your membership type does not qualify for this group." };
	}
	const existing = await getGroupMember(db, groupId, memberId);
	if (!existing || existing.status !== "invited") {
		return { ok: false, error: "No invitation for this group." };
	}
	const now = utcIso(new Date());
	await db
		.prepare(
			`UPDATE group_members SET status = 'active', joined_at = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(now, now, existing.id)
		.run();
	const member = await getGroupMember(db, groupId, memberId);
	return { ok: true, member: member ?? undefined };
}

export async function leaveGroup(
	db: D1Database,
	groupId: number,
	memberId: number,
): Promise<GroupActionResult> {
	const existing = await getGroupMember(db, groupId, memberId);
	if (!existing) return { ok: false, error: "Not a member of this group." };
	await db.prepare("DELETE FROM group_members WHERE id = ?").bind(existing.id).run();
	return { ok: true, member: existing };
}

export async function countActiveGroupAdmins(
	db: D1Database,
	groupId: number,
): Promise<number> {
	const row = await db
		.prepare(
			`SELECT COUNT(*) AS n FROM group_members
       WHERE group_id = ? AND role = 'admin' AND status = 'active'`,
		)
		.bind(groupId)
		.first<{ n: number }>();
	return Number(row?.n ?? 0);
}

export async function isLastActiveGroupAdmin(
	db: D1Database,
	groupId: number,
	targetMemberId: number,
): Promise<boolean> {
	const existing = await getGroupMember(db, groupId, targetMemberId);
	if (!existing || existing.status !== "active" || existing.role !== "admin") {
		return false;
	}
	const count = await countActiveGroupAdmins(db, groupId);
	return count <= 1;
}

export async function setGroupMemberRole(
	db: D1Database,
	groupId: number,
	targetMemberId: number,
	role: GroupMemberRole,
): Promise<GroupActionResult> {
	const existing = await getGroupMember(db, groupId, targetMemberId);
	if (!existing || existing.status !== "active") {
		return { ok: false, error: "Active group member not found." };
	}
	if (role !== "admin" && (await isLastActiveGroupAdmin(db, groupId, targetMemberId))) {
		return {
			ok: false,
			error: "Cannot demote or remove the group's last admin.",
			code: "last_admin",
		};
	}
	const now = utcIso(new Date());
	await db
		.prepare(
			`UPDATE group_members SET role = ?, updated_at = ? WHERE id = ?`,
		)
		.bind(role, now, existing.id)
		.run();
	const member = await getGroupMember(db, groupId, targetMemberId);
	return { ok: true, member: member ?? undefined };
}

export async function removeGroupMember(
	db: D1Database,
	groupId: number,
	targetMemberId: number,
): Promise<GroupActionResult> {
	const existing = await getGroupMember(db, groupId, targetMemberId);
	if (!existing || existing.status !== "active") {
		return { ok: false, error: "Active group member not found." };
	}
	if (await isLastActiveGroupAdmin(db, groupId, targetMemberId)) {
		return {
			ok: false,
			error: "Cannot remove the group's last admin.",
			code: "last_admin",
		};
	}
	await db.prepare("DELETE FROM group_members WHERE id = ?").bind(existing.id).run();
	return { ok: true, member: existing };
}

export function memberAuditSnapshot(m: GroupMemberRow | null): unknown {
	if (!m) return null;
	return {
		groupId: m.groupId,
		memberId: m.memberId,
		role: m.role,
		status: m.status,
		joinedAt: m.joinedAt,
	};
}

export { assertManageGroup };