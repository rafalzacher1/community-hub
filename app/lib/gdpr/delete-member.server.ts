import { countSiteAdmins } from "../db.server";
import { deleteMemberPhotoIfExists } from "../profile-photo.server";

export type DeleteMemberResult =
	| { ok: true }
	| { ok: false; code: "not_found" | "last_site_admin" | "error"; error?: string };

const ANON_EMAIL_SUFFIX = "@anonymised.local";

/**
 * Canonical GDPR deletion: purge secrets/tokens, anonymise or remove PII everywhere,
 * then anonymise the member row (financial/moderation rows may retain non-PII facts).
 */
export async function deleteOrAnonymiseMember(
	db: D1Database,
	memberId: number,
	opts?: { r2?: R2Bucket | null; photoKey?: string | null },
): Promise<DeleteMemberResult> {
	const member = await db
		.prepare(`SELECT id, email, site_role, photo_key FROM members WHERE id = ? AND deleted_at IS NULL`)
		.bind(memberId)
		.first<{ id: number; email: string; site_role: string; photo_key: string | null }>();
	if (!member) return { ok: false, code: "not_found" };
	if (member.site_role === "site_admin") {
		const admins = await countSiteAdmins(db);
		if (admins <= 1) return { ok: false, code: "last_site_admin" };
	}

	const email = String(member.email).toLowerCase();
	const now = new Date().toISOString();

	await db.prepare(`DELETE FROM auth_tokens WHERE member_id = ?`).bind(memberId).run();
	await db.prepare(`DELETE FROM preference_tokens WHERE member_id = ?`).bind(memberId).run();
	await db.prepare(`DELETE FROM calendar_tokens WHERE member_id = ?`).bind(memberId).run();
	await db.prepare(`DELETE FROM thread_follows WHERE member_id = ?`).bind(memberId).run();
	await db.prepare(`DELETE FROM consents WHERE member_id = ?`).bind(memberId).run();
	await db.prepare(`DELETE FROM deliveries WHERE member_id = ?`).bind(memberId).run();
	await db.prepare(`DELETE FROM group_members WHERE member_id = ?`).bind(memberId).run();
	await db.prepare(`DELETE FROM data_requests WHERE member_id = ?`).bind(memberId).run();

	await db
		.prepare(`DELETE FROM forum_reports WHERE reporter_id = ?`)
		.bind(memberId)
		.run();
	await db
		.prepare(`DELETE FROM forum_threads WHERE author_id = ?`)
		.bind(memberId)
		.run();
	await db
		.prepare(`DELETE FROM forum_posts WHERE author_id = ?`)
		.bind(memberId)
		.run();
	await db
		.prepare(`DELETE FROM forum_moderation_log WHERE actor_id = ?`)
		.bind(memberId)
		.run();

	const ms = await db
		.prepare(`SELECT id FROM memberships WHERE member_id = ?`)
		.bind(memberId)
		.all<{ id: number }>();
	for (const row of ms.results ?? []) {
		await db
			.prepare(`DELETE FROM membership_reminder_sends WHERE membership_id = ?`)
			.bind(row.id)
			.run();
		await db
			.prepare(`DELETE FROM membership_history WHERE membership_id = ?`)
			.bind(row.id)
			.run();
	}
	await db
		.prepare(`UPDATE memberships SET ended_at = ?, updated_at = ? WHERE member_id = ? AND ended_at IS NULL`)
		.bind(now, now, memberId)
		.run();

	const regs = await db
		.prepare(`SELECT id FROM event_registrations WHERE member_id = ?`)
		.bind(memberId)
		.all<{ id: number }>();
	for (const reg of regs.results ?? []) {
		await db
			.prepare(`DELETE FROM event_registration_sends WHERE registration_id = ?`)
			.bind(reg.id)
			.run();
	}
	await db
		.prepare(
			`UPDATE event_registrations SET member_id = NULL, guest_name = NULL, guest_email = NULL
       WHERE member_id = ?`,
		)
		.bind(memberId)
		.run();

	await db
		.prepare(`UPDATE payments SET member_id = NULL, updated_at = ? WHERE member_id = ?`)
		.bind(now, memberId)
		.run();

	await db
		.prepare(`DELETE FROM email_send_log WHERE LOWER(to_email) = ?`)
		.bind(email)
		.run();
	await db
		.prepare(`DELETE FROM subscribers WHERE LOWER(email) = ?`)
		.bind(email)
		.run();

	await db
		.prepare(`DELETE FROM custom_field_values WHERE entity_type = 'member' AND entity_id = ?`)
		.bind(memberId)
		.run();

	await db
		.prepare(
			`UPDATE audit_log SET actor_id = NULL WHERE actor_id = ?`,
		)
		.bind(memberId)
		.run();
	await db
		.prepare(
			`UPDATE audit_log SET before_json = NULL, after_json = NULL
       WHERE entity_type = 'member' AND entity_id = ?`,
		)
		.bind(memberId)
		.run();

	await db
		.prepare(`UPDATE import_jobs SET created_by = NULL WHERE created_by = ?`)
		.bind(memberId)
		.run();
	await db
		.prepare(`UPDATE announcements SET created_by = NULL WHERE created_by = ?`)
		.bind(memberId)
		.run();
	await db
		.prepare(`UPDATE segments SET created_by = NULL WHERE created_by = ?`)
		.bind(memberId)
		.run();

	const photoKey = opts?.photoKey ?? member.photo_key;
	if (opts?.r2 && photoKey) {
		await deleteMemberPhotoIfExists(opts.r2, photoKey);
	}

	const anonEmail = `deleted-${memberId}${ANON_EMAIL_SUFFIX}`;
	await db
		.prepare(
			`UPDATE members SET
        email = ?,
        password_hash = '',
        first_name = 'Deleted',
        last_name = 'User',
        display_name = NULL,
        phone = NULL,
        bio = NULL,
        photo_key = NULL,
        account_status = 'deleted',
        deleted_at = ?,
        directory_visibility = 'hidden',
        updated_at = ?
       WHERE id = ?`,
		)
		.bind(anonEmail, now, now, memberId)
		.run();

	return { ok: true };
}