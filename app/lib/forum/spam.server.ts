import { utcIso } from "../membership/dates.server";
import type { ForumSettings } from "./settings.server";

export function countLinksInBody(body: string): number {
	const mdLinks = body.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi) ?? [];
	let remainder = body;
	for (const chunk of mdLinks) {
		remainder = remainder.replace(chunk, "");
	}
	const bare = remainder.match(/https?:\/\/[^\s)<]+/gi) ?? [];
	return mdLinks.length + bare.length;
}

export type SpamCheckResult =
	| { ok: true }
	| { ok: false; error: string; code: string };

export async function assertForumPostAllowed(
	db: D1Database,
	memberId: number,
	bodyMd: string,
	settings: ForumSettings,
): Promise<SpamCheckResult> {
	const links = countLinksInBody(bodyMd);
	if (links > settings.maxLinksPerPost) {
		return {
			ok: false,
			error: `Posts may contain at most ${settings.maxLinksPerPost} links.`,
			code: "too_many_links",
		};
	}

	const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
	const hourRow = await db
		.prepare(
			`SELECT COUNT(*) AS c FROM forum_posts WHERE author_id = ? AND created_at >= ?`,
		)
		.bind(memberId, hourAgo)
		.first<{ c: number }>();
	if (Number(hourRow?.c ?? 0) >= settings.postsPerHour) {
		return {
			ok: false,
			error: "You are posting too quickly. Please try again later.",
			code: "rate_limit",
		};
	}

	const member = await db
		.prepare(`SELECT created_at FROM members WHERE id = ?`)
		.bind(memberId)
		.first<{ created_at: string }>();
	const joinedAt = member?.created_at ? new Date(member.created_at) : new Date();
	const newUntil = joinedAt.getTime() + settings.newMemberDays * 24 * 60 * 60 * 1000;
	if (Date.now() < newUntil) {
		const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
		const dayRow = await db
			.prepare(
				`SELECT COUNT(*) AS c FROM forum_posts WHERE author_id = ? AND created_at >= ?`,
			)
			.bind(memberId, dayAgo)
			.first<{ c: number }>();
		if (Number(dayRow?.c ?? 0) >= settings.newMemberPostsPerDay) {
			return {
				ok: false,
				error: "New members have a daily posting limit. Please try again tomorrow.",
				code: "new_member_limit",
			};
		}
	}

	return { ok: true };
}

export async function enqueueForumReplyJob(
	db: D1Database,
	postId: number,
): Promise<void> {
	const now = utcIso(new Date());
	await db
		.prepare(
			`INSERT INTO scheduled_jobs (kind, run_at, payload_json, status, created_at, updated_at)
       VALUES ('forum_reply_notify', ?, ?, 'pending', ?, ?)`,
		)
		.bind(now, JSON.stringify({ postId }), now, now)
		.run();
}