export const EVENT_VISIBILITIES = ["public", "members", "group", "tiers"] as const;
export type EventVisibility = (typeof EVENT_VISIBILITIES)[number];

export const EVENT_STATUSES = ["draft", "published", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type EventRow = {
	id: number;
	slug: string;
	title: string;
	description: string | null;
	startsAt: string;
	endsAt: string | null;
	timezone: string;
	location: string | null;
	onlineUrl: string | null;
	capacity: number | null;
	visibility: EventVisibility;
	groupId: number | null;
	registrationOpensAt: string | null;
	registrationClosesAt: string | null;
	status: EventStatus;
	archivedAt: string | null;
	createdBy: number | null;
	createdAt: string;
	updatedAt: string;
	tierTypeIds: number[];
};

export type EventUpsertInput = {
	title: string;
	slug?: string;
	description?: string | null;
	startsAtLocal: string;
	endsAtLocal?: string | null;
	timezone: string;
	location?: string | null;
	onlineUrl?: string | null;
	capacity?: number | null;
	visibility: EventVisibility;
	groupId?: number | null;
	registrationOpensAtLocal?: string | null;
	registrationClosesAtLocal?: string | null;
	status?: EventStatus;
	tierTypeIds?: number[];
};