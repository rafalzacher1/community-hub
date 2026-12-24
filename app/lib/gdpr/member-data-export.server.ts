import { getMemberConsents } from "../consents.server";
import { listPaymentsForMember } from "../payments/payments.server";
import { toSafeUser } from "../auth.server";
import { getUserById } from "../services/users.server";
import { csvRow } from "../spreadsheet-csv.server";

const FORBIDDEN_KEYS = /password|token|session|secret|hash/i;

export type MemberDataExport = {
	exportedAt: string;
	memberId: number;
	profile: Record<string, unknown>;
	customFields: { fieldId: number; label: string; value: string | null }[];
	memberships: unknown[];
	membershipHistory: unknown[];
	groups: unknown[];
	eventRegistrations: unknown[];
	forumThreads: unknown[];
	forumPosts: unknown[];
	threadFollows: unknown[];
	consents: unknown[];
	payments: unknown[];
	subscriber: unknown | null;
};

function scrubUnknown(value: unknown): unknown {
	if (value == null || typeof value !== "object") return value;
	if (Array.isArray(value)) return value.map(scrubUnknown);
	const out: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
		if (FORBIDDEN_KEYS.test(k)) continue;
		out[k] = scrubUnknown(v);
	}
	return out;
}

export async function buildMemberDataExport(
	db: D1Database,
	memberId: number,
): Promise<MemberDataExport | null> {
	const user = await getUserById(db, memberId);
	if (!user) return null;
	const profile = scrubUnknown(toSafeUser(user)) as Record<string, unknown>;

	const customFields = await db
		.prepare(
			`SELECT cfv.field_id, cfd.label, cfv.value FROM custom_field_values cfv
       JOIN custom_field_defs cfd ON cfd.id = cfv.field_id
       WHERE cfv.entity_type = 'member' AND cfv.entity_id = ?`,
		)
		.bind(memberId)
		.all<{ field_id: number; label: string; value: string | null }>();

	const memberships = await db
		.prepare(`SELECT * FROM memberships WHERE member_id = ?`)
		.bind(memberId)
		.all<Record<string, unknown>>();

	const membershipIds = (memberships.results ?? []).map((m) => Number(m.id));
	let membershipHistory: Record<string, unknown>[] = [];
	if (membershipIds.length) {
		const ph = membershipIds.map(() => "?").join(",");
		const hist = await db
			.prepare(`SELECT * FROM membership_history WHERE membership_id IN (${ph})`)
			.bind(...membershipIds)
			.all<Record<string, unknown>>();
		membershipHistory = hist.results ?? [];
	}

	const groups = await db
		.prepare(
			`SELECT g.slug, g.name, gm.role, gm.status, gm.joined_at FROM group_members gm
       JOIN groups g ON g.id = gm.group_id WHERE gm.member_id = ?`,
		)
		.bind(memberId)
		.all<Record<string, unknown>>();

	const eventRegistrations = await db
		.prepare(
			`SELECT e.slug, e.title, er.status, er.registered_at, er.checked_in_at
       FROM event_registrations er JOIN events e ON e.id = er.event_id WHERE er.member_id = ?`,
		)
		.bind(memberId)
		.all<Record<string, unknown>>();

	const forumThreads = await db
		.prepare(`SELECT id, title, created_at, status FROM forum_threads WHERE author_id = ?`)
		.bind(memberId)
		.all<Record<string, unknown>>();

	const forumPosts = await db
		.prepare(`SELECT id, thread_id, body_md, created_at, status FROM forum_posts WHERE author_id = ?`)
		.bind(memberId)
		.all<Record<string, unknown>>();

	const threadFollows = await db
		.prepare(`SELECT thread_id, notify, created_at FROM thread_follows WHERE member_id = ?`)
		.bind(memberId)
		.all<Record<string, unknown>>();

	const consents = await getMemberConsents(db, memberId);
	const payments = await listPaymentsForMember(db, memberId).then((rows) =>
		rows.map((p) => ({
			id: p.id,
			amountMinor: p.amountMinor,
			currency: p.currency,
			status: p.status,
			purpose: p.purpose,
			receiptJson: p.receiptJson,
			createdAt: p.createdAt,
			refundedAmountMinor: p.refundedAmountMinor,
		})),
	);

	const sub = await db
		.prepare(`SELECT email, confirmed_at, unsubscribed_at FROM subscribers WHERE LOWER(email) = ?`)
		.bind(String(user.email).toLowerCase())
		.first<Record<string, unknown>>();

	return {
		exportedAt: new Date().toISOString(),
		memberId,
		profile,
		customFields: (customFields.results ?? []).map((r) => ({
			fieldId: Number(r.field_id),
			label: String(r.label),
			value: r.value != null ? String(r.value) : null,
		})),
		memberships: memberships.results ?? [],
		membershipHistory,
		groups: groups.results ?? [],
		eventRegistrations: eventRegistrations.results ?? [],
		forumThreads: forumThreads.results ?? [],
		forumPosts: forumPosts.results ?? [],
		threadFollows: threadFollows.results ?? [],
		consents,
		payments,
		subscriber: sub ?? null,
	};
}

export function memberExportToJson(data: MemberDataExport): string {
	const text = JSON.stringify(data, null, 2);
	if (FORBIDDEN_KEYS.test(text)) {
		throw new Error("Export leaked forbidden field names");
	}
	return text;
}

export function memberExportToCsv(data: MemberDataExport): string {
	const lines: string[] = [];
	lines.push(csvRow(["section", "key", "value"]));
	const flat = (section: string, key: string, value: string) => {
		lines.push(csvRow([section, key, value]));
	};
	flat("profile", "email", String(data.profile.email ?? ""));
	flat("profile", "firstName", String(data.profile.firstName ?? ""));
	flat("profile", "lastName", String(data.profile.lastName ?? ""));
	for (const m of data.memberships as Record<string, unknown>[]) {
		flat("membership", "status", String(m.status ?? ""));
		flat("membership", "type_id", String(m.type_id ?? ""));
	}
	for (const r of data.eventRegistrations as Record<string, unknown>[]) {
		flat("event", String(r.slug ?? ""), String(r.status ?? ""));
	}
	for (const p of data.forumPosts as Record<string, unknown>[]) {
		flat("forum_post", String(p.id ?? ""), String(p.body_md ?? "").slice(0, 200));
	}
	for (const c of data.consents as { purpose: string; granted: boolean; at: string }[]) {
		flat("consent", c.purpose, `${c.granted} @ ${c.at}`);
	}
	for (const pay of data.payments as {
		id: unknown;
		amountMinor: unknown;
		currency: unknown;
		status: unknown;
	}[]) {
		flat(
			"payment",
			String(pay.id),
			`${pay.amountMinor} ${pay.currency} ${pay.status}`,
		);
	}
	return lines.join("\n") + "\n";
}

export function exportContainsForbiddenSecrets(data: MemberDataExport): boolean {
	const blob = JSON.stringify(data).toLowerCase();
	return (
		blob.includes("password_hash") ||
		blob.includes("$2b$") ||
		blob.includes("token_hash") ||
		blob.includes("session_id")
	);
}