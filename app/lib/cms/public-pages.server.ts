import { renderForumMarkdown } from "../forum/sanitize.server";

export type PublicCmsPage = {
	slug: string;
	title: string;
	bodyHtml: string;
	publishedAt: string | null;
};

export async function getPublishedCmsPageBySlug(
	db: D1Database,
	slug: string,
): Promise<PublicCmsPage | null> {
	const row = await db
		.prepare(
			`SELECT slug, title, content, published_at FROM pages
       WHERE slug = ? AND status = 'published' LIMIT 1`,
		)
		.bind(slug)
		.first<{
			slug: string;
			title: string;
			content: string | null;
			published_at: string | null;
		}>();
	if (!row) return null;
	return {
		slug: String(row.slug),
		title: String(row.title),
		bodyHtml: renderForumMarkdown(String(row.content ?? "")),
		publishedAt: row.published_at != null ? String(row.published_at) : null,
	};
}

export type PublicNavLink = { label: string; href: string };

export function parsePublicNavLinks(raw: unknown): PublicNavLink[] {
	if (!Array.isArray(raw)) return [];
	const out: PublicNavLink[] = [];
	for (const item of raw) {
		if (!item || typeof item !== "object") continue;
		const o = item as Record<string, unknown>;
		const label = String(o.label ?? o.name ?? "").trim();
		const href = String(o.href ?? "").trim();
		if (label && href.startsWith("/")) out.push({ label, href });
	}
	return out;
}

export async function loadPublicNavigation(db: D1Database): Promise<PublicNavLink[]> {
	const row = await db
		.prepare(`SELECT selected_links FROM navigation ORDER BY id DESC LIMIT 1`)
		.first<{ selected_links: string | null }>();
	if (!row?.selected_links) return [];
	try {
		return parsePublicNavLinks(JSON.parse(row.selected_links));
	} catch {
		return [];
	}
}