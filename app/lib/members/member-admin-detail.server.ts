import { getMemberConsents } from "../consents.server";
import { loadPrimaryMembershipForMember } from "../membership/member-view.server";
import { listMembershipHistory } from "../membership/status.server";
import { listPaymentsForMember } from "../payments/payments.server";
import { toSafeUser } from "../auth.server";
import { getUserById } from "../services/users.server";

export type MemberAdminDetail = {
	profile: ReturnType<typeof toSafeUser> & { id: number };
	customFields: { fieldId: number; label: string; value: string | null }[];
	membership: Awaited<ReturnType<typeof loadPrimaryMembershipForMember>>;
	membershipHistory: { membershipId: number; fromStatus: string | null; toStatus: string; reason: string; at: string }[];
	groups: { groupId: number; slug: string; name: string; role: string; status: string }[];
	events: {
		eventId: number;
		eventSlug: string;
		eventTitle: string;
		status: string;
		registeredAt: string | null;
		checkedInAt: string | null;
	}[];
	payments: Awaited<ReturnType<typeof listPaymentsForMember>>;
	consents: Awaited<ReturnType<typeof getMemberConsents>>;
	auditEntries: {
		id: number;
		at: string;
		action: string;
		entityType: string;
		entityId: number | null;
		actorId: number | null;
	}[];
};

export async function loadMemberAdminDetail(
	db: D1Database,
	memberId: number,
): Promise<MemberAdminDetail | null> {
	const user = await getUserById(db, memberId);
	if (!user) return null;
	const profile = { ...toSafeUser(user), id: user.id };

	const fieldRows = await db
		.prepare(
			`SELECT cfv.field_id, cfd.label, cfv.value
       FROM custom_field_values cfv
       JOIN custom_field_defs cfd ON cfd.id = cfv.field_id
       WHERE cfv.entity_type = 'member' AND cfv.entity_id = ?
       ORDER BY cfd.sort_order ASC, cfd.id ASC`,
		)
		.bind(memberId)
		.all<{ field_id: number; label: string; value: string | null }>();

	const membership = await loadPrimaryMembershipForMember(db, memberId);
	let membershipHistory: MemberAdminDetail["membershipHistory"] = [];
	if (membership) {
		const hist = await listMembershipHistory(db, membership.membershipId);
		membershipHistory = hist.map((h) => ({
			membershipId: membership.membershipId,
			fromStatus: h.from_status,
			toStatus: h.to_status,
			reason: h.reason,
			at: h.at,
		}));
	}

	const groupRes = await db
		.prepare(
			`SELECT g.id AS group_id, g.slug, g.name, gm.role, gm.status
       FROM group_members gm
       JOIN groups g ON g.id = gm.group_id
       WHERE gm.member_id = ?
       ORDER BY g.name ASC`,
		)
		.bind(memberId)
		.all<{
			group_id: number;
			slug: string;
			name: string;
			role: string;
			status: string;
		}>();

	const eventRes = await db
		.prepare(
			`SELECT e.id AS event_id, e.slug AS event_slug, e.title AS event_title,
        er.status, er.registered_at, er.checked_in_at
       FROM event_registrations er
       JOIN events e ON e.id = er.event_id
       WHERE er.member_id = ?
       ORDER BY er.registered_at DESC
       LIMIT 100`,
		)
		.bind(memberId)
		.all<{
			event_id: number;
			event_slug: string;
			event_title: string;
			status: string;
			registered_at: string | null;
			checked_in_at: string | null;
		}>();

	const payments = await listPaymentsForMember(db, memberId);
	const consents = await getMemberConsents(db, memberId);

	const msIds = await db
		.prepare(`SELECT id FROM memberships WHERE member_id = ?`)
		.bind(memberId)
		.all<{ id: number }>();
	const membershipIds = (msIds.results ?? []).map((r) => Number(r.id));

	let auditSql = `
    SELECT id, at, action, entity_type, entity_id, actor_id FROM audit_log
    WHERE actor_id = ? OR (entity_type = 'member' AND entity_id = ?)`;
	const auditBinds: unknown[] = [memberId, memberId];
	if (membershipIds.length) {
		const ph = membershipIds.map(() => "?").join(",");
		auditSql += ` OR (entity_type = 'membership' AND entity_id IN (${ph}))`;
		auditBinds.push(...membershipIds);
	}
	auditSql += ` ORDER BY at DESC LIMIT 80`;

	const auditRes = await db
		.prepare(auditSql)
		.bind(...auditBinds)
		.all<{
			id: number;
			at: string;
			action: string;
			entity_type: string;
			entity_id: number | null;
			actor_id: number | null;
		}>();

	return {
		profile,
		customFields: (fieldRows.results ?? []).map((r) => ({
			fieldId: Number(r.field_id),
			label: String(r.label),
			value: r.value != null ? String(r.value) : null,
		})),
		membership,
		membershipHistory,
		groups: (groupRes.results ?? []).map((r) => ({
			groupId: Number(r.group_id),
			slug: String(r.slug),
			name: String(r.name),
			role: String(r.role),
			status: String(r.status),
		})),
		events: (eventRes.results ?? []).map((r) => ({
			eventId: Number(r.event_id),
			eventSlug: String(r.event_slug),
			eventTitle: String(r.event_title),
			status: String(r.status),
			registeredAt: r.registered_at != null ? String(r.registered_at) : null,
			checkedInAt: r.checked_in_at != null ? String(r.checked_in_at) : null,
		})),
		payments,
		consents,
		auditEntries: (auditRes.results ?? []).map((r) => ({
			id: Number(r.id),
			at: String(r.at),
			action: String(r.action),
			entityType: String(r.entity_type),
			entityId: r.entity_id != null ? Number(r.entity_id) : null,
			actorId: r.actor_id != null ? Number(r.actor_id) : null,
		})),
	};
}

export function memberDetailHasNoPasswordHash(detail: MemberAdminDetail): boolean {
	const json = JSON.stringify(detail);
	return !json.includes("password_hash") && !json.includes("$2");
}