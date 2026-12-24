import type { AdminDirectoryQuery } from "./admin-directory.server";

/** Parse directory filters from a URL (dashboard export, API, bulk). */
export function parseAdminDirectoryQuery(url: URL): AdminDirectoryQuery {
	const p = url.searchParams;
	return {
		q: p.get("q") ?? undefined,
		membershipTypeId: p.has("membershipTypeId")
			? Number(p.get("membershipTypeId"))
			: undefined,
		membershipStatus: p.get("membershipStatus") ?? undefined,
		groupId: p.has("groupId") ? Number(p.get("groupId")) : undefined,
		expiringWithinDays: p.has("expiringWithinDays")
			? Number(p.get("expiringWithinDays"))
			: undefined,
		lapsedOnly: p.get("lapsedOnly") === "1",
		customFieldId: p.has("customFieldId") ? Number(p.get("customFieldId")) : undefined,
		customFieldValue: p.get("customFieldValue") ?? undefined,
		segmentId: p.has("segmentId") ? Number(p.get("segmentId")) : undefined,
		sort: (p.get("sort") as AdminDirectoryQuery["sort"]) ?? "name",
		sortDir: p.get("sortDir") === "desc" ? "desc" : "asc",
		page: p.has("page") ? Number(p.get("page")) : 1,
		pageSize: p.has("pageSize") ? Number(p.get("pageSize")) : 25,
	};
}