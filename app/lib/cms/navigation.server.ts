import type { PublicNavLink } from "./public-pages.server";

export async function loadNavigationJson(db: D1Database): Promise<PublicNavLink[]> {
	const row = await db
		.prepare(`SELECT selected_links FROM navigation ORDER BY id DESC LIMIT 1`)
		.first<{ selected_links: string | null }>();
	if (!row?.selected_links) return [];
	try {
		const parsed = JSON.parse(row.selected_links) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed
			.map((item) => {
				if (!item || typeof item !== "object") return null;
				const o = item as Record<string, unknown>;
				const label = String(o.label ?? "").trim();
				const href = String(o.href ?? "").trim();
				if (!label || !href.startsWith("/")) return null;
				return { label, href };
			})
			.filter((x): x is PublicNavLink => x != null);
	} catch {
		return [];
	}
}

export async function savePublicNavigation(
	db: D1Database,
	links: PublicNavLink[],
): Promise<void> {
	const now = new Date().toISOString();
	const json = JSON.stringify(links);
	const existing = await db
		.prepare(`SELECT id FROM navigation ORDER BY id DESC LIMIT 1`)
		.first<{ id: number }>();
	if (existing?.id) {
		await db
			.prepare(`UPDATE navigation SET selected_links = ?, updated_at = ? WHERE id = ?`)
			.bind(json, now, existing.id)
			.run();
		return;
	}
	await db
		.prepare(`INSERT INTO navigation (selected_links, created_at, updated_at) VALUES (?, ?, ?)`)
		.bind(json, now, now)
		.run();
}