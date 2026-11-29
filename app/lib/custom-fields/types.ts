/** Custom field definition scopes (M4 + M5). UI wired for `member` only in this milestone. */
export const CUSTOM_FIELD_SCOPES = [
	"member",
	"registration",
	"membership_type",
	"group",
	"event_registration",
] as const;
export type CustomFieldScope = (typeof CUSTOM_FIELD_SCOPES)[number];

export const CUSTOM_FIELD_TYPES = [
	"text",
	"long_text",
	"number",
	"date",
	"single_select",
	"multi_select",
	"checkbox",
	"url",
] as const;
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export const CUSTOM_FIELD_VISIBILITY = [
	"admin",
	"member",
	"directory",
] as const;
export type CustomFieldVisibility = (typeof CUSTOM_FIELD_VISIBILITY)[number];

export const DIRECTORY_VISIBILITY = ["hidden", "members", "public"] as const;
export type DirectoryVisibility = (typeof DIRECTORY_VISIBILITY)[number];

export type CustomFieldDefRow = {
	id: number;
	scope: CustomFieldScope;
	key: string;
	label: string;
	type: CustomFieldType;
	options: string[];
	required: boolean;
	visibility: CustomFieldVisibility;
	membershipTypeId: number | null;
	contextId: number | null;
	sortOrder: number;
	archivedAt: string | null;
};

export type CustomFieldAttachTarget = {
	scope: CustomFieldScope;
	membershipTypeId?: number | null;
	contextId?: number | null;
};