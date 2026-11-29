import { sendMail } from "../mail/send.server";
import { applyGenericTemplatePlaceholders } from "../mail/template-placeholders.server";
import { resolvePublicSiteUrl } from "../membership/reminders.server";
import { formatEventInTimeZone } from "./format-display";

export type EventRemindersCronResult = { sent: number; skipped: number };

async function loadTemplate(
	db: D1Database,
	key: string,
): Promise<{ subject: string; body: string } | null> {
	const row = await db
		.prepare(`SELECT subject, body_md FROM email_templates WHERE key = ? LIMIT 1`)
		.bind(key)
		.first<{ subject: string; body_md: string }>();
	if (!row) return null;
	return { subject: row.subject, body: row.body_md ?? "" };
}

async function alreadySent(
	db: D1Database,
	registrationId: number,
	kind: string,
	periodKey: string,
): Promise<boolean> {
	const row = await db
		.prepare(
			`SELECT 1 AS ok FROM event_registration_sends
       WHERE registration_id = ? AND kind = ? AND period_key = ? LIMIT 1`,
		)
		.bind(registrationId, kind, periodKey)
		.first<{ ok: number }>();
	return Boolean(row?.ok);
}

async function recordSend(
	db: D1Database,
	registrationId: number,
	kind: string,
	periodKey: string,
	emailLogId: number | null,
): Promise<boolean> {
	const res = await db
		.prepare(
			`INSERT OR IGNORE INTO event_registration_sends
       (registration_id, kind, period_key, email_log_id) VALUES (?, ?, ?, ?)`,
		)
		.bind(registrationId, kind, periodKey, emailLogId)
		.run();
	return (res.meta?.changes ?? 0) > 0;
}

export async function sendWaitlistPromotedEmail(
	db: D1Database,
	registrationId: number,
	opts: {
		toEmail: string;
		eventTitle: string;
		eventStartsAt: string;
		eventTimezone: string;
		eventSlug: string;
		baseUrl: string;
	},
): Promise<boolean> {
	const periodKey = "promoted";
	if (await alreadySent(db, registrationId, "waitlist_promoted", periodKey)) {
		return false;
	}
	const tpl = await loadTemplate(db, "event_waitlist_promoted");
	if (!tpl) return false;
	const eventUrl = `${opts.baseUrl.replace(/\/$/, "")}/events/${opts.eventSlug}`;
	const values = {
		event_title: opts.eventTitle,
		event_starts: formatEventInTimeZone(opts.eventStartsAt, opts.eventTimezone),
		event_url: eventUrl,
	};
	const subject = applyGenericTemplatePlaceholders(tpl.subject, values);
	const body = applyGenericTemplatePlaceholders(tpl.body, values);
	const sent = await sendMail(db, {
		to: opts.toEmail,
		subject,
		text: body,
		category: "event_waitlist_promoted",
	});
	if (!sent.ok) return false;
	const recorded = await recordSend(
		db,
		registrationId,
		"waitlist_promoted",
		periodKey,
		sent.logId ?? null,
	);
	return recorded;
}

export async function runEventRemindersCron(
	db: D1Database,
	opts?: { baseUrl?: string; now?: Date },
): Promise<EventRemindersCronResult> {
	const now = opts?.now ?? new Date();
	const baseUrl = opts?.baseUrl ?? (await resolvePublicSiteUrl(db));
	const nowIso = now.toISOString();
	let sent = 0;
	let skipped = 0;

	const { results } = await db
		.prepare(
			`SELECT e.id, e.slug, e.title, e.starts_at, e.timezone, e.reminder_hours_before,
              r.id AS reg_id, r.member_id, r.guest_email,
              COALESCE(m.email, r.guest_email) AS to_email
       FROM events e
       JOIN event_registrations r ON r.event_id = e.id AND r.status = 'going'
       LEFT JOIN members m ON m.id = r.member_id
       WHERE e.status = 'published' AND e.archived_at IS NULL AND e.starts_at > ?`,
		)
		.bind(nowIso)
		.all<Record<string, unknown>>();

	const tpl = await loadTemplate(db, "event_reminder_1d");
	if (!tpl) return { sent: 0, skipped: (results ?? []).length };

	for (const row of results ?? []) {
		const hours = Number(row.reminder_hours_before ?? 24);
		const starts = new Date(String(row.starts_at));
		const diffMs = starts.getTime() - now.getTime();
		const windowMs = hours * 60 * 60 * 1000;
		const slack = 60 * 60 * 1000;
		if (diffMs > windowMs + slack || diffMs < windowMs - slack) {
			skipped += 1;
			continue;
		}
		const regId = Number(row.reg_id);
		const periodKey = String(row.starts_at).slice(0, 10);
		if (await alreadySent(db, regId, "event_reminder", periodKey)) {
			skipped += 1;
			continue;
		}
		const email = row.to_email != null ? String(row.to_email) : "";
		if (!email) {
			skipped += 1;
			continue;
		}
		const eventUrl = `${baseUrl.replace(/\/$/, "")}/events/${String(row.slug)}`;
		const values = {
			event_title: String(row.title),
			event_starts: formatEventInTimeZone(String(row.starts_at), String(row.timezone)),
			event_url: eventUrl,
		};
		const mail = await sendMail(db, {
			to: email,
			subject: applyGenericTemplatePlaceholders(tpl.subject, values),
			text: applyGenericTemplatePlaceholders(tpl.body, values),
			category: "event_reminder",
		});
		if (!mail.ok) {
			skipped += 1;
			continue;
		}
		const recorded = await recordSend(
			db,
			regId,
			"event_reminder",
			periodKey,
			mail.logId ?? null,
		);
		if (recorded) sent += 1;
		else skipped += 1;
	}
	return { sent, skipped };
}

export async function notifyWaitlistPromotion(
	db: D1Database,
	event: { slug: string; title: string; startsAt: string; timezone: string },
	registrationId: number,
	baseUrl: string,
): Promise<boolean> {
	const row = await db
		.prepare(
			`SELECT COALESCE(m.email, r.guest_email) AS to_email FROM event_registrations r
       LEFT JOIN members m ON m.id = r.member_id WHERE r.id = ?`,
		)
		.bind(registrationId)
		.first<{ to_email: string | null }>();
	const email = row?.to_email != null ? String(row.to_email) : "";
	if (!email) return false;
	return sendWaitlistPromotedEmail(db, registrationId, {
		toEmail: email,
		eventTitle: event.title,
		eventStartsAt: event.startsAt,
		eventTimezone: event.timezone,
		eventSlug: event.slug,
		baseUrl,
	});
}

export async function sendGuestRsvpConfirmEmail(
	db: D1Database,
	opts: {
		toEmail: string;
		eventTitle: string;
		eventStartsAt: string;
		eventTimezone: string;
		confirmUrl: string;
	},
): Promise<void> {
	const tpl = await loadTemplate(db, "event_guest_rsvp");
	if (!tpl) return;
	const values = {
		event_title: opts.eventTitle,
		event_starts: formatEventInTimeZone(opts.eventStartsAt, opts.eventTimezone),
		confirm_url: opts.confirmUrl,
	};
	await sendMail(db, {
		to: opts.toEmail,
		subject: applyGenericTemplatePlaceholders(tpl.subject, values),
		text: applyGenericTemplatePlaceholders(tpl.body, values),
		category: "event_guest_rsvp",
	});
}