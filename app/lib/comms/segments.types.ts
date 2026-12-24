export type SegmentRules = {
	includeNewsletterSubscribers?: boolean;
	membershipTypeIds?: number[];
	membershipStatuses?: string[];
	groupIds?: number[];
	customFields?: { fieldId: number; value: string }[];
	joinedAfter?: string;
	joinedBefore?: string;
};

export function parseSegmentRules(raw: string): SegmentRules {
	try {
		const o = JSON.parse(raw) as Record<string, unknown>;
		const rules: SegmentRules = {};
		if (o.includeNewsletterSubscribers === true) {
			rules.includeNewsletterSubscribers = true;
		}
		if (Array.isArray(o.membershipTypeIds)) {
			rules.membershipTypeIds = o.membershipTypeIds
				.map((v) => Number(v))
				.filter((n) => Number.isInteger(n));
		}
		if (Array.isArray(o.membershipStatuses)) {
			rules.membershipStatuses = o.membershipStatuses.map((v) => String(v));
		}
		if (Array.isArray(o.groupIds)) {
			rules.groupIds = o.groupIds.map((v) => Number(v)).filter((n) => Number.isInteger(n));
		}
		if (Array.isArray(o.customFields)) {
			rules.customFields = o.customFields
				.map((e) => e as Record<string, unknown>)
				.map((e) => ({ fieldId: Number(e.fieldId), value: String(e.value ?? "") }))
				.filter((e) => Number.isInteger(e.fieldId) && e.value.length > 0);
		}
		if (typeof o.joinedAfter === "string" && o.joinedAfter) {
			rules.joinedAfter = o.joinedAfter;
		}
		if (typeof o.joinedBefore === "string" && o.joinedBefore) {
			rules.joinedBefore = o.joinedBefore;
		}
		return rules;
	} catch {
		return {};
	}
}

export function rulesJson(rules: SegmentRules): string {
	return JSON.stringify(rules);
}