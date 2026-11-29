import { memberMeetsGroupTierRules } from "./access.server";
import { getGroupById } from "./groups.server";
import { getGroupMember } from "./membership.server";
import { utcIso } from "../membership/dates.server";
import type { GroupRow } from "./types";

export type BulkAddMemberResult = {
	memberId: number;
	ok: boolean;
	code: string;
	message: string;
};

async function latestSiteMembership(
	db: D1Database,
	memberId: number,
): Promise<{ status: string; typeId: number | null } | null> {
	const row = await db
		.prepare(
			`SELECT status, type_id FROM memberships
       WHERE member_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1`,
		)
		.bind(memberId)
		.first<{ status: string; type_id: number }>();
	if (!row) return null;
	return { status: String(row.status), typeId: row.type_id ?? null };
}

/** Admin bulk add: active members meeting tier rules; skips others with per-member reason. */
export async function bulkAddMembersToGroup(
	db: D1Database,
	groupId: number,
	memberIds: number[],
): Promise<BulkAddMemberResult[]> {
	const group = await getGroupById(db, groupId);
	if (!group || group.archivedAt) {
		return memberIds.map((memberId) => ({
			memberId,
			ok: false,
			code: "group_not_found",
			message: "Group not found.",
		}));
	}
	const results: BulkAddMemberResult[] = [];
	for (const memberId of memberIds) {
		results.push(await adminAddOneMemberToGroup(db, group, memberId));
	}
	return results;
}

export async function adminAddOneMemberToGroup(
	db: D1Database,
	group: GroupRow,
	memberId: number,
): Promise<BulkAddMemberResult> {
	const ms = await latestSiteMembership(db, memberId);
	if (!ms) {
		return {
			memberId,
			ok: false,
			code: "no_membership",
			message: "No membership record.",
		};
	}
	if (ms.status === "pending" || ms.status === "suspended" || ms.status === "lapsed") {
		return {
			memberId,
			ok: false,
			code: "ineligible_status",
			message: `Skipped: site membership is ${ms.status}.`,
		};
	}
	if (ms.status !== "active") {
		return {
			memberId,
			ok: false,
			code: "ineligible_status",
			message: `Skipped: site membership is ${ms.status}.`,
		};
	}
	if (!memberMeetsGroupTierRules(group, ms.typeId)) {
		return {
			memberId,
			ok: false,
			code: "tier_restricted",
			message: "Skipped: membership type does not qualify for this group.",
		};
	}
	const existing = await getGroupMember(db, group.id, memberId);
	if (existing?.status === "active") {
		return {
			memberId,
			ok: false,
			code: "already_member",
			message: "Already an active member.",
		};
	}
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
			.bind(group.id, memberId, now, now, now)
			.run();
	}
	return {
		memberId,
		ok: true,
		code: "added",
		message: "Added to group.",
	};
}