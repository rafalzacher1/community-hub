export const GROUP_KINDS = ["group", "committee", "section"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

export const GROUP_VISIBILITIES = ["public", "members"] as const;
export type GroupVisibility = (typeof GROUP_VISIBILITIES)[number];

export const GROUP_JOIN_POLICIES = ["open", "request", "invite"] as const;
export type GroupJoinPolicy = (typeof GROUP_JOIN_POLICIES)[number];

export const GROUP_MEMBER_ROLES = ["member", "moderator", "admin"] as const;
export type GroupMemberRole = (typeof GROUP_MEMBER_ROLES)[number];

export const GROUP_MEMBER_STATUSES = ["active", "requested", "invited"] as const;
export type GroupMemberStatus = (typeof GROUP_MEMBER_STATUSES)[number];

export type GroupRow = {
	id: number;
	name: string;
	slug: string;
	kind: GroupKind;
	description: string | null;
	visibility: GroupVisibility;
	joinPolicy: GroupJoinPolicy;
	parentGroupId: number | null;
	forumEnabled: boolean;
	archivedAt: string | null;
	createdAt: string;
	updatedAt: string;
	membershipTypeIds: number[];
};

export type GroupMemberRow = {
	id: number;
	groupId: number;
	memberId: number;
	role: GroupMemberRole;
	status: GroupMemberStatus;
	joinedAt: string | null;
	email?: string;
	displayName?: string;
};

export type GroupUpsertInput = {
	name: string;
	slug?: string;
	kind: GroupKind;
	description?: string | null;
	visibility: GroupVisibility;
	joinPolicy: GroupJoinPolicy;
	parentGroupId?: number | null;
	forumEnabled?: boolean;
	membershipTypeIds?: number[];
};