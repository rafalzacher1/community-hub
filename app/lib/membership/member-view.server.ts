import {
	getMembershipRecordById,
	getMembershipTypeById,
	listMembershipHistory,
	markMembershipRenewed,
} from "./status.server";

export type MemberMembershipView = {
	membershipId: number;
	typeName: string;
	typeSlug: string;
	status: string;
	joinedAt: string | null;
	currentPeriodStart: string | null;
	expiresAt: string | null;
	priceMinor: number | null;
	currency: string;
	isFree: boolean;
	canSelfRenew: boolean;
	history: {
		fromStatus: string | null;
		toStatus: string;
		reason: string;
		at: string;
	}[];
};

export async function loadPrimaryMembershipForMember(
	db: D1Database,
	memberId: number,
): Promise<MemberMembershipView | null> {
	const row = await db
		.prepare(
			`SELECT ms.id, ms.status, ms.joined_at, ms.current_period_start, ms.expires_at, ms.type_id
       FROM memberships ms
       WHERE ms.member_id = ? AND ms.ended_at IS NULL
       ORDER BY ms.id DESC LIMIT 1`,
		)
		.bind(memberId)
		.first<{
			id: number;
			status: string;
			joined_at: string | null;
			current_period_start: string | null;
			expires_at: string | null;
			type_id: number;
		}>();
	if (!row) return null;

	const type = await getMembershipTypeById(db, row.type_id);
	if (!type) return null;

	const history = await listMembershipHistory(db, row.id);
	const isFree = type.priceMinor == null;
	const canSelfRenew =
		isFree && (row.status === "active" || row.status === "lapsed");

	return {
		membershipId: row.id,
		typeName: type.name,
		typeSlug: type.slug,
		status: row.status,
		joinedAt: row.joined_at,
		currentPeriodStart: row.current_period_start,
		expiresAt: row.expires_at,
		priceMinor: type.priceMinor,
		currency: type.currency,
		isFree,
		canSelfRenew,
		history: history.map((h) => ({
			fromStatus: h.from_status,
			toStatus: h.to_status,
			reason: h.reason,
			at: h.at,
		})),
	};
}

export async function renewOwnFreeMembership(
	db: D1Database,
	memberId: number,
	membershipId: number,
) {
	const record = await getMembershipRecordById(db, membershipId);
	if (!record || record.memberId !== memberId) {
		return { ok: false as const, error: "Membership not found." };
	}
	const type = await getMembershipTypeById(db, record.typeId);
	if (!type) return { ok: false as const, error: "Membership type not found." };
	if (type.priceMinor != null) {
		return {
			ok: false as const,
			error:
				"Online payment for paid memberships is not available yet. Please contact an administrator to mark your renewal as paid.",
		};
	}
	return markMembershipRenewed(db, {
		membershipId,
		actorId: memberId,
		reason: "membership.member_renewed",
	});
}