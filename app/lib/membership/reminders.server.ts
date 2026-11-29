import {
	addUtcDays,
	utcDateOnly,
	utcDateOnlyFromIso,
} from "./dates.server";
import { applySafeTemplatePlaceholders } from "~/lib/mail/template-placeholders.server";
import { sendMail } from "~/lib/mail/send.server";

export const RENEWAL_REMINDER_RULES = [
	{ key: "renewal_reminder_30d_before", offsetDays: -30, lapsedOnly: false },
	{ key: "renewal_reminder_7d_before", offsetDays: -7, lapsedOnly: false },
	{ key: "renewal_reminder_on_expiry", offsetDays: 0, lapsedOnly: false },
	{
		key: "renewal_reminder_7d_after_lapse",
		offsetDays: 7,
		lapsedOnly: true,
	},
] as const;

export type RenewalReminderRuleKey =
	(typeof RENEWAL_REMINDER_RULES)[number]["key"];

export type RenewalRemindersCronResult = {
	sent: number;
	skipped: number;
	errors: string[];
};

type MembershipRow = {
	membership_id: number;
	member_id: number;
	email: string;
	member_name: string;
	status: string;
	expires_at: string;
	type_name: string;
};

async function loadTemplate(
	db: D1Database,
	key: string,
): Promise<{ subject: string; body: string } | null> {
	const row = await db
		.prepare(
			"SELECT subject, body_md FROM email_templates WHERE key = ? LIMIT 1",
		)
		.bind(key)
		.first<{ subject: string; body_md: string }>();
	if (!row) return null;
	return { subject: row.subject, body: row.body_md ?? "" };
}

async function alreadySent(
	db: D1Database,
	membershipId: number,
	ruleKey: string,
	periodKey: string,
): Promise<boolean> {
	const row = await db
		.prepare(
			`SELECT 1 AS ok FROM membership_reminder_sends
       WHERE membership_id = ? AND rule_key = ? AND period_key = ? LIMIT 1`,
		)
		.bind(membershipId, ruleKey, periodKey)
		.first<{ ok: number }>();
	return Boolean(row?.ok);
}

async function recordSend(
	db: D1Database,
	membershipId: number,
	ruleKey: string,
	periodKey: string,
	emailLogId: number | null,
): Promise<boolean> {
	const res = await db
		.prepare(
			`INSERT OR IGNORE INTO membership_reminder_sends
       (membership_id, rule_key, period_key, email_log_id) VALUES (?, ?, ?, ?)`,
		)
		.bind(membershipId, ruleKey, periodKey, emailLogId)
		.run();
	return (res.meta?.changes ?? 0) > 0;
}

function ruleMatchesToday(
	rule: (typeof RENEWAL_REMINDER_RULES)[number],
	today: string,
	expiryDay: string,
	status: string,
): boolean {
	const triggerDay = addUtcDays(expiryDay, rule.offsetDays);
	if (today !== triggerDay) return false;
	if (rule.lapsedOnly) return status === "lapsed";
	return status === "active";
}

async function sendReminderForRow(
	db: D1Database,
	row: MembershipRow,
	ruleKey: string,
	periodKey: string,
	renewBaseUrl: string,
): Promise<boolean> {
	if (await alreadySent(db, row.membership_id, ruleKey, periodKey)) {
		return false;
	}
	const tpl = await loadTemplate(db, ruleKey);
	if (!tpl) return false;

	const renewLink = `${renewBaseUrl.replace(/\/$/, "")}/dashboard/membership`;
	const expiryDisplay = utcDateOnlyFromIso(row.expires_at);

	const values = {
		member_name: row.member_name,
		membership_type: row.type_name,
		expiry_date: expiryDisplay,
		renew_link: renewLink,
	};

	const subject = applySafeTemplatePlaceholders(tpl.subject, values);
	const body = applySafeTemplatePlaceholders(tpl.body, values);

	const result = await sendMail(db, {
		to: row.email,
		subject,
		text: body,
		category: "renewal_reminder",
	});

	if (!result.ok) {
		throw new Error(result.error);
	}

	const recorded = await recordSend(
		db,
		row.membership_id,
		ruleKey,
		periodKey,
		result.logId ?? null,
	);
	return recorded;
}

/**
 * Send renewal reminders for the given UTC calendar day. Run before lapse cron so
 * on-expiry reminders fire while membership is still active.
 */
export async function resolvePublicSiteUrl(db: D1Database): Promise<string> {
	const row = await db
		.prepare("SELECT value FROM settings WHERE key = 'public_site_url' LIMIT 1")
		.first<{ value: string }>();
	const trimmed = row?.value?.trim();
	return trimmed || "http://127.0.0.1:8787";
}

export async function runRenewalRemindersCron(
	db: D1Database,
	options: { asOf?: Date; renewBaseUrl: string },
): Promise<RenewalRemindersCronResult> {
	const asOf = options.asOf ?? new Date();
	const today = utcDateOnly(asOf);
	const result: RenewalRemindersCronResult = {
		sent: 0,
		skipped: 0,
		errors: [],
	};

	const { results } = await db
		.prepare(
			`SELECT ms.id AS membership_id, ms.member_id, ms.status, ms.expires_at,
              m.email,
              COALESCE(NULLIF(m.display_name, ''), NULLIF(TRIM(COALESCE(m.first_name, '') || ' ' || COALESCE(m.last_name, '')), ''), m.email) AS member_name,
              mt.name AS type_name
       FROM memberships ms
       JOIN members m ON m.id = ms.member_id
       JOIN membership_types mt ON mt.id = ms.type_id
       WHERE ms.ended_at IS NULL
         AND ms.expires_at IS NOT NULL
         AND ms.status IN ('active', 'lapsed')`,
		)
		.all<MembershipRow>();

	for (const row of results ?? []) {
		const expiryDay = utcDateOnlyFromIso(row.expires_at);
		const periodKey = expiryDay;

		for (const rule of RENEWAL_REMINDER_RULES) {
			if (!ruleMatchesToday(rule, today, expiryDay, row.status)) {
				continue;
			}
			try {
				const sent = await sendReminderForRow(
					db,
					row,
					rule.key,
					periodKey,
					options.renewBaseUrl,
				);
				if (sent) result.sent += 1;
				else result.skipped += 1;
			} catch (e) {
				result.errors.push(
					`${row.membership_id}/${rule.key}: ${e instanceof Error ? e.message : String(e)}`,
				);
			}
		}
	}

	return result;
}