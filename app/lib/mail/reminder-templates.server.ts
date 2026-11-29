import { RENEWAL_REMINDER_RULES } from "~/lib/membership/reminders.server";
import { applySafeTemplatePlaceholders } from "./template-placeholders.server";

export type ReminderTemplateRow = {
	key: string;
	subject: string;
	bodyMd: string;
	updatedAt: string | null;
};

export async function listRenewalReminderTemplates(
	db: D1Database,
): Promise<ReminderTemplateRow[]> {
	const keys = RENEWAL_REMINDER_RULES.map((r) => r.key);
	const placeholders = keys.map(() => "?").join(",");
	const { results } = await db
		.prepare(
			`SELECT key, subject, body_md, updated_at FROM email_templates WHERE key IN (${placeholders})`,
		)
		.bind(...keys)
		.all<{
			key: string;
			subject: string;
			body_md: string;
			updated_at: string | null;
		}>();
	return (results ?? []).map((r) => ({
		key: r.key,
		subject: r.subject,
		bodyMd: r.body_md,
		updatedAt: r.updated_at,
	}));
}

export async function updateRenewalReminderTemplate(
	db: D1Database,
	key: string,
	input: { subject: string; bodyMd: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
	const allowed = new Set(RENEWAL_REMINDER_RULES.map((r) => r.key));
	if (!allowed.has(key as (typeof RENEWAL_REMINDER_RULES)[number]["key"])) {
		return { ok: false, error: "Unknown template key." };
	}
	if (!input.subject.trim() || !input.bodyMd.trim()) {
		return { ok: false, error: "Subject and body are required." };
	}
	applySafeTemplatePlaceholders(input.subject, {
		member_name: "x",
		membership_type: "x",
		expiry_date: "x",
		renew_link: "https://example.test/renew",
	});
	await db
		.prepare(
			`UPDATE email_templates SET subject = ?, body_md = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE key = ?`,
		)
		.bind(input.subject.trim(), input.bodyMd.trim(), key)
		.run();
	return { ok: true };
}

export type ReminderSendLogRow = {
	id: number;
	sentAt: string;
	ruleKey: string;
	periodKey: string;
	membershipId: number;
	memberEmail: string;
	subject: string | null;
};

export async function listRenewalReminderSendLog(
	db: D1Database,
	limit = 100,
): Promise<ReminderSendLogRow[]> {
	const { results } = await db
		.prepare(
			`SELECT mrs.id, mrs.sent_at, mrs.rule_key, mrs.period_key, mrs.membership_id,
              m.email AS member_email, e.subject
       FROM membership_reminder_sends mrs
       JOIN memberships ms ON ms.id = mrs.membership_id
       JOIN members m ON m.id = ms.member_id
       LEFT JOIN email_send_log e ON e.id = mrs.email_log_id
       ORDER BY mrs.id DESC
       LIMIT ?`,
		)
		.bind(limit)
		.all<{
			id: number;
			sent_at: string;
			rule_key: string;
			period_key: string;
			membership_id: number;
			member_email: string;
			subject: string | null;
		}>();
	return (results ?? []).map((r) => ({
		id: r.id,
		sentAt: r.sent_at,
		ruleKey: r.rule_key,
		periodKey: r.period_key,
		membershipId: r.membership_id,
		memberEmail: r.member_email,
		subject: r.subject,
	}));
}