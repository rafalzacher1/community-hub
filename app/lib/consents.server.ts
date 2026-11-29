export const MARKETING_CONSENT_PURPOSE = "marketing_email";

export type ConsentRow = {
	purpose: string;
	granted: boolean;
	source: string | null;
	policyVersion: string | null;
	at: string;
};

export async function getMemberConsents(
	db: D1Database,
	memberId: number,
): Promise<ConsentRow[]> {
	const res = await db
		.prepare(
			`SELECT purpose, granted, source, policy_version, at
       FROM consents WHERE member_id = ? ORDER BY at DESC`,
		)
		.bind(memberId)
		.all<{
			purpose: string;
			granted: number;
			source: string | null;
			policy_version: string | null;
			at: string;
		}>();
	return (res.results ?? []).map((r) => ({
		purpose: String(r.purpose),
		granted: Boolean(r.granted),
		source: r.source != null ? String(r.source) : null,
		policyVersion:
			r.policy_version != null ? String(r.policy_version) : null,
		at: String(r.at),
	}));
}

export async function getLatestMarketingConsent(
	db: D1Database,
	memberId: number,
): Promise<ConsentRow | null> {
	const row = await db
		.prepare(
			`SELECT purpose, granted, source, policy_version, at FROM consents
       WHERE member_id = ? AND purpose = ? ORDER BY at DESC LIMIT 1`,
		)
		.bind(memberId, MARKETING_CONSENT_PURPOSE)
		.first<{
			purpose: string;
			granted: number;
			source: string | null;
			policy_version: string | null;
			at: string;
		}>();
	if (!row) return null;
	return {
		purpose: String(row.purpose),
		granted: Boolean(row.granted),
		source: row.source != null ? String(row.source) : null,
		policyVersion:
			row.policy_version != null ? String(row.policy_version) : null,
		at: String(row.at),
	};
}

export async function recordMarketingConsent(
	db: D1Database,
	memberId: number,
	granted: boolean,
	source: string,
	policyVersion = "2026-01",
): Promise<void> {
	const now = new Date().toISOString();
	await db
		.prepare(
			`INSERT INTO consents (member_id, purpose, granted, source, policy_version, at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			memberId,
			MARKETING_CONSENT_PURPOSE,
			granted ? 1 : 0,
			source,
			policyVersion,
			now,
			now,
		)
		.run();
}