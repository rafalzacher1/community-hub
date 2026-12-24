export const FORUM_POST_STATUSES = ["visible", "hidden", "removed"] as const;
export type ForumPostStatus = (typeof FORUM_POST_STATUSES)[number];

export type ForumThreadRow = {
	id: number;
	groupId: number | null;
	title: string;
	authorId: number;
	pinned: boolean;
	locked: boolean;
	status: string;
	lastPostAt: string | null;
	createdAt: string;
	updatedAt: string;
};

export type ForumPostRow = {
	id: number;
	threadId: number;
	authorId: number;
	bodyMd: string;
	status: ForumPostStatus;
	editedAt: string | null;
	createdAt: string;
	updatedAt: string;
};