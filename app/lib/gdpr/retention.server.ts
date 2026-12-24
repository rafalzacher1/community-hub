import { deleteOrAnonymiseMember } from "./delete-member.server";

export type RetentionSettings = {
	enabled: boolean;
	lapsedYears: number;
};

const KEY_ENABLED = "gdpr_retention_lapsed_enabled";
const KEY_YEARS = "gdpr_retention_lapsed_years";

export async function getRetentionSettings(db: D1Database): Promise<RetentionSettings> {
	const rows = await db
		.prepare(`SELECT key, value FROM settings WHERE key IN (?, ?)`)
		.bind(KEY_ENABLED, KEY_YEARS)
		.all<{ key: string; value: string }>();
	const map = new Map((rows.results ?? []).map((r) => [String(r.key), String(r.value)]));
	const enabled = map.get(KEY_ENABLED) === "1";
	const years = Number(map.get(KEY_YEARS) ?? 0);
	return {
		enabled,
		lapsedYears: Number.isFinite(years) && years > 0 ? years : 0,
	};
}

export async function upsertRetentionSettings(
	db: D1Database,
	input: RetentionSettings,
): Promise<void> {
	const now = new Date().toISOString();
	const pairs: [string, string][] = [
		[KEY_ENABLED, input.enabled && input.lapsedYears > 0 ? "1" : "0"],
		[KEY_YEARS, String(Math.max(0, input.lapsedYears))],
	];
	for (const [key, value] of pairs) {
		await db
			.prepare(
				`INSERT INTO settings (key, value, created_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
			)
			.bind(key, value, now)
			.run();
	}
}

export type RetentionCandidate = {
	memberId: number;
	email: string;
	lapsedSince: string | null;
};

export async function listRetentionCandidates(
	db: D1Database,
	settings?: RetentionSettings,
): Promise<RetentionCandidate[]> {
	const cfg = settings ?? (await getRetentionSettings(db));
	if (!cfg.enabled || cfg.lapsedYears <= 0) return [];
	const cutoff = new Date();
	cutoff.setUTCFullYear(cutoff.getUTCFullYear() - cfg.lapsedYears);
	const cutoffIso = cutoff.toISOString();
	const res = await db
		.prepare(
			`SELECT m.id, m.email, ms.updated_at AS lapsed_since FROM members m
       JOIN memberships ms ON ms.member_id = m.id AND ms.ended_at IS NULL
       WHERE m.deleted_at IS NULL AND ms.status = 'lapsed' AND ms.updated_at <= ?`,
		)
		.bind(cutoffIso)
		.all<{ id: number; email: string; lapsed_since: string }>();
	return (res.results ?? []).map((r) => ({
		memberId: Number(r.id),
		email: String(r.email),
		lapsedSince: String(r.lapsed_since),
	}));
}

export async function runRetentionPurgeCron(
	db: D1Database,
	opts?: { dryRun?: boolean },
): Promise<{ candidates: number; purged: number }> {
	const settings = await getRetentionSettings(db);
	const candidates = await listRetentionCandidates(db, settings);
	if (opts?.dryRun || !settings.enabled) {
		return { candidates: candidates.length, purged: 0 };
	}
	let purged = 0;
	for (const c of candidates) {
		const res = await deleteOrAnonymiseMember(db, c.memberId);
		if (res.ok) purged += 1;
	}
	return { candidates: candidates.length, purged };
}