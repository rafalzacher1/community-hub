export type AnnouncementAudience =
	| { type: "public" }
	| { type: "all_members" }
	| { type: "membership_tier"; membershipTypeId: number }
	| { type: "group"; groupId: number };

export type AnnouncementRecord = {
	id: number;
	title: string;
	bodyMd: string;
	bodyHtml: string;
	audience: AnnouncementAudience;
	pinned: boolean;
	publishedAt: string | null;
	expiresAt: string | null;
	createdBy: number | null;
	createdAt: string;
	updatedAt: string;
};

export function parseAnnouncementAudience(raw: string): AnnouncementAudience | null {
	try {
		const o = JSON.parse(raw) as Record<string, unknown>;
		const type = String(o.type ?? "");
		if (type === "public") return { type: "public" };
		if (type === "all_members") return { type: "all_members" };
		if (type === "membership_tier") {
			const id = Number(o.membershipTypeId);
			if (!Number.isInteger(id)) return null;
			return { type: "membership_tier", membershipTypeId: id };
		}
		if (type === "group") {
			const id = Number(o.groupId);
			if (!Number.isInteger(id)) return null;
			return { type: "group", groupId: id };
		}
		return null;
	} catch {
		return null;
	}
}

export function audienceJson(audience: AnnouncementAudience): string {
	return JSON.stringify(audience);
}