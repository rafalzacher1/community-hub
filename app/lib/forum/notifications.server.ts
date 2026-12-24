import { sendMail } from "../mail/send.server";
import { applyGenericTemplatePlaceholders } from "../mail/template-placeholders.server";
import { resolvePublicSiteUrl } from "../membership/reminders.server";
import { forumBodyToPlainText } from "./sanitize.server";

export type ForumNotifyCronResult = { sent: number; skipped: number };

async function loadTemplate(db: D1Database): Promise<{ subject: string; body: string } | null> {
	const row = await db
		.prepare(`SELECT subject, body_md FROM email_templates WHERE key = 'forum_thread_reply' LIMIT 1`)
		.first<{ subject: string; body_md: string }>();
	return row ? { subject: row.subject, body: row.body_md } : null;
}

async function recordSend(
	db: D1Database,
	postId: number,
	memberId: number,
	emailLogId: number | null,
): Promise<boolean> {
	const res = await db
		.prepare(
			`INSERT OR IGNORE INTO forum_reply_notification_sends (post_id, member_id, email_log_id)
       VALUES (?, ?, ?)`,
		)
		.bind(postId, memberId, emailLogId)
		.run();
	return (res.meta?.changes ?? 0) > 0;
}

export async function notifyFollowersForPost(
	db: D1Database,
	postId: number,
	opts?: { baseUrl?: string },
): Promise<{ sent: number; skipped: number }> {
	const tpl = await loadTemplate(db);
	if (!tpl) return { sent: 0, skipped: 0 };

	const row = await db
		.prepare(
			`SELECT p.id, p.author_id, p.body_md, p.thread_id, t.title AS thread_title, t.group_id,
              g.slug AS group_slug
       FROM forum_posts p
       JOIN forum_threads t ON t.id = p.thread_id
       LEFT JOIN groups g ON g.id = t.group_id
       WHERE p.id = ? AND p.status = 'visible'`,
		)
		.bind(postId)
		.first<Record<string, unknown>>();
	if (!row) return { sent: 0, skipped: 0 };

	const author = await db
		.prepare(`SELECT display_name, email FROM members WHERE id = ?`)
		.bind(row.author_id)
		.first<{ display_name: string | null; email: string }>();

	const { results: followers } = await db
		.prepare(
			`SELECT tf.member_id, m.email, m.display_name
       FROM thread_follows tf
       JOIN members m ON m.id = tf.member_id
       WHERE tf.thread_id = ? AND tf.notify = 1 AND tf.member_id != ?`,
		)
		.bind(row.thread_id, row.author_id)
		.all<{ member_id: number; email: string; display_name: string | null }>();

	const baseUrl = (opts?.baseUrl ?? (await resolvePublicSiteUrl(db))).replace(/\/$/, "");
	const groupSlug = row.group_slug != null ? String(row.group_slug) : null;
	const threadUrl =
		groupSlug != null
			? `${baseUrl}/groups/${groupSlug}/forum/threads/${row.thread_id}`
			: `${baseUrl}/forum/threads/${row.thread_id}`;

	const excerpt = forumBodyToPlainText(String(row.body_md)).slice(0, 280);
	let sent = 0;
	let skipped = 0;

	for (const f of followers ?? []) {
		if (await db
			.prepare(
				`SELECT 1 AS ok FROM forum_reply_notification_sends WHERE post_id = ? AND member_id = ?`,
			)
			.bind(postId, f.member_id)
			.first()) {
			skipped += 1;
			continue;
		}
		const values = {
			thread_title: String(row.thread_title),
			author_name: author?.display_name || author?.email || "Member",
			excerpt,
			thread_url: threadUrl,
		};
		const mail = await sendMail(db, {
			to: f.email,
			subject: applyGenericTemplatePlaceholders(tpl.subject, values),
			text: applyGenericTemplatePlaceholders(tpl.body, values),
			category: "forum_thread_reply",
		});
		if (!mail.ok) {
			skipped += 1;
			continue;
		}
		if (await recordSend(db, postId, f.member_id, mail.logId ?? null)) sent += 1;
		else skipped += 1;
	}
	return { sent, skipped };
}

/** Process pending forum_reply_notify jobs (M5 scheduled_jobs path). */
export async function runForumReplyNotificationsCron(
	db: D1Database,
	opts?: { baseUrl?: string; limit?: number },
): Promise<ForumNotifyCronResult> {
	const limit = opts?.limit ?? 25;
	const { results } = await db
		.prepare(
			`SELECT id, payload_json FROM scheduled_jobs
       WHERE kind = 'forum_reply_notify' AND status = 'pending'
       ORDER BY id ASC LIMIT ?`,
		)
		.bind(limit)
		.all<{ id: number; payload_json: string }>();

	let sent = 0;
	let skipped = 0;
	for (const job of results ?? []) {
		let postId = 0;
		try {
			const payload = JSON.parse(job.payload_json) as { postId?: number };
			postId = Number(payload.postId);
		} catch {
			await db
				.prepare(`UPDATE scheduled_jobs SET status = 'failed', updated_at = ? WHERE id = ?`)
				.bind(new Date().toISOString(), job.id)
				.run();
			continue;
		}
		if (!Number.isInteger(postId)) continue;
		const result = await notifyFollowersForPost(db, postId, opts);
		sent += result.sent;
		skipped += result.skipped;
		await db
			.prepare(`UPDATE scheduled_jobs SET status = 'done', updated_at = ? WHERE id = ?`)
			.bind(new Date().toISOString(), job.id)
			.run();
	}
	return { sent, skipped };
}