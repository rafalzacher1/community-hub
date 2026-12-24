export type ForumSettings = {
	siteForumEnabled: boolean;
	postsPerHour: number;
	newMemberPostsPerDay: number;
	newMemberDays: number;
	maxLinksPerPost: number;
};

const DEFAULTS: ForumSettings = {
	siteForumEnabled: false,
	postsPerHour: 30,
	newMemberPostsPerDay: 10,
	newMemberDays: 7,
	maxLinksPerPost: 5,
};

const KEYS = {
	siteForumEnabled: "site_forum_enabled",
	postsPerHour: "forum_posts_per_hour",
	newMemberPostsPerDay: "forum_new_member_posts_per_day",
	newMemberDays: "forum_new_member_days",
	maxLinksPerPost: "forum_max_links_per_post",
} as const;

function parseBool(v: string | null | undefined): boolean {
	return v === "1" || v === "true" || v === "yes";
}

function parseIntSetting(v: string | null | undefined, fallback: number): number {
	const n = Number(v);
	return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export async function getForumSettings(db: D1Database): Promise<ForumSettings> {
	const { results } = await db
		.prepare(
			`SELECT key, value FROM settings WHERE key IN (?, ?, ?, ?, ?)`,
		)
		.bind(
			KEYS.siteForumEnabled,
			KEYS.postsPerHour,
			KEYS.newMemberPostsPerDay,
			KEYS.newMemberDays,
			KEYS.maxLinksPerPost,
		)
		.all<{ key: string; value: string }>();
	const map = new Map((results ?? []).map((r) => [r.key, r.value]));
	return {
		siteForumEnabled: parseBool(map.get(KEYS.siteForumEnabled) ?? "0"),
		postsPerHour: parseIntSetting(map.get(KEYS.postsPerHour), DEFAULTS.postsPerHour),
		newMemberPostsPerDay: parseIntSetting(
			map.get(KEYS.newMemberPostsPerDay),
			DEFAULTS.newMemberPostsPerDay,
		),
		newMemberDays: parseIntSetting(map.get(KEYS.newMemberDays), DEFAULTS.newMemberDays),
		maxLinksPerPost: parseIntSetting(
			map.get(KEYS.maxLinksPerPost),
			DEFAULTS.maxLinksPerPost,
		),
	};
}

export async function isSiteForumEnabled(db: D1Database): Promise<boolean> {
	const row = await db
		.prepare(`SELECT value FROM settings WHERE key = ? LIMIT 1`)
		.bind(KEYS.siteForumEnabled)
		.first<{ value: string }>();
	return parseBool(row?.value);
}