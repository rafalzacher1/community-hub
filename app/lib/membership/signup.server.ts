/**
 * Signup / approval façade over the membership status engine (#14).
 */

import type { MembershipRecordStatus } from "../permissions";
import { isFreePrice } from "../payments/pricing.server";
import {
	activateMembership,
	createPendingMembership,
	getMembershipRecordById,
	getMembershipTypeById,
	transitionStatus,
} from "./status.server";

export type { MembershipTypeRow } from "./types";

export async function getPublicMembershipTypeById(
	db: D1Database,
	typeId: number,
) {
	const type = await getMembershipTypeById(db, typeId);
	if (!type || type.archivedAt || !type.isPublic) return null;
	return type;
}

export async function resolvePublicMembershipTypeId(
	db: D1Database,
	raw: string | null | undefined,
): Promise<number | null> {
	if (raw == null || String(raw).trim() === "") return null;
	const label = String(raw).trim().toLowerCase();
	const row = await db
		.prepare(
			`SELECT id FROM membership_types
       WHERE archived_at IS NULL AND is_public = 1
         AND (lower(slug) = ? OR lower(name) = lower(?))`,
		)
		.bind(label, String(raw).trim())
		.first<{ id: number }>();
	return row ? Number(row.id) : null;
}

export async function listPublicMembershipTypes(db: D1Database) {
	const res = await db
		.prepare(
			`SELECT id FROM membership_types
       WHERE archived_at IS NULL AND is_public = 1 ORDER BY sort_order, name`,
		)
		.all<{ id: number }>();
	const out = [];
	for (const row of res.results ?? []) {
		const type = await getMembershipTypeById(db, Number(row.id));
		if (type && !type.archivedAt) out.push(type);
	}
	return out;
}

/** After email verification: create pending membership, optionally activate. */
export async function createPendingMembershipAfterVerify(
	db: D1Database,
	memberId: number,
	typeId: number,
	requiresApproval: boolean,
): Promise<{ membershipId: number; status: MembershipRecordStatus }> {
	const created = await createPendingMembership(db, {
		memberId,
		typeId,
		reason: "email_verified",
	});
	if (!created.ok) {
		throw new Error(created.error);
	}
	const membershipId = created.membershipId;
	const type = await getMembershipTypeById(db, typeId);
	if (!requiresApproval && type && isFreePrice(type.priceMinor)) {
		const activated = await activateMembership(db, {
			membershipId,
			reason: "auto_on_verify",
		});
		if (!activated.ok) {
			throw new Error(activated.error);
		}
		return { membershipId, status: "active" };
	}
	return { membershipId, status: "pending" };
}

export async function activateMembershipRecord(
	db: D1Database,
	membershipId: number,
	actorId: number | null,
	reason: string,
) {
	const result = await activateMembership(db, {
		membershipId,
		actorId,
		reason,
	});
	if (!result.ok) throw new Error(result.error);
	return result;
}

export async function rejectMembershipRecord(
	db: D1Database,
	membershipId: number,
	actorId: number,
	reason: string,
) {
	const result = await transitionStatus(db, {
		membershipId,
		toStatus: "suspended",
		reason,
		actorId,
		suspendedReason: reason,
	});
	if (!result.ok) throw new Error(result.error);
	const now = new Date().toISOString();
	await db
		.prepare(`UPDATE memberships SET ended_at = ?, updated_at = ? WHERE id = ?`)
		.bind(now, now, membershipId)
		.run();
	return result;
}

export type PendingApprovalRow = {
	membershipId: number;
	memberId: number;
	email: string;
	firstName: string | null;
	lastName: string | null;
	typeName: string;
	joinedAt: string | null;
};

export async function listPendingMembershipApprovals(
	db: D1Database,
): Promise<PendingApprovalRow[]> {
	const res = await db
		.prepare(
			`SELECT ms.id AS membershipId, m.id AS memberId, m.email, m.first_name, m.last_name,
              mt.name AS typeName, ms.joined_at AS joinedAt
       FROM memberships ms
       JOIN members m ON m.id = ms.member_id
       JOIN membership_types mt ON mt.id = ms.type_id
       WHERE ms.status = 'pending' AND ms.ended_at IS NULL
         AND m.email_verified_at IS NOT NULL AND m.deleted_at IS NULL
       ORDER BY ms.created_at ASC`,
		)
		.all<Record<string, unknown>>();
	return (res.results ?? []).map((r) => ({
		membershipId: Number(r.membershipId),
		memberId: Number(r.memberId),
		email: String(r.email),
		firstName: r.first_name != null ? String(r.first_name) : null,
		lastName: r.last_name != null ? String(r.last_name) : null,
		typeName: String(r.typeName),
		joinedAt: r.joinedAt != null ? String(r.joinedAt) : null,
	}));
}

export async function getMembershipApprovalSnapshot(
	db: D1Database,
	membershipId: number,
): Promise<Record<string, unknown> | null> {
	const row = await getMembershipRecordById(db, membershipId);
	if (!row) {
		const ended = await db
			.prepare(
				`SELECT id, member_id, type_id, status, joined_at, approved_at, ended_at
         FROM memberships WHERE id = ?`,
			)
			.bind(membershipId)
			.first<Record<string, unknown>>();
		if (!ended) return null;
		return {
			id: Number(ended.id),
			memberId: Number(ended.member_id),
			typeId: Number(ended.type_id),
			status: String(ended.status),
			joinedAt: ended.joined_at,
			approvedAt: ended.approved_at,
			endedAt: ended.ended_at,
		};
	}
	return {
		id: row.id,
		memberId: row.memberId,
		typeId: row.typeId,
		status: row.status,
		joinedAt: row.joinedAt,
		approvedAt: row.approvedAt,
		endedAt: row.endedAt,
	};
}