/**
 * Every SQLite table must appear here so new tables cannot be added without a GDPR decision.
 */

export type GdprTableKind =
	| "non_member_pii"
	| "purge_on_member_delete"
	| "anonymise_on_member_delete";

export type GdprTableEntry = {
	kind: GdprTableKind;
	note: string;
};

/** Keys must match `sqlite_master.name` for user tables (no sqlite_ internal). */
export const GDPR_TABLE_REGISTRY: Record<string, GdprTableEntry> = {
	settings: { kind: "non_member_pii", note: "Site configuration and retention keys" },
	members: { kind: "purge_on_member_delete", note: "Anonymise member row; remove secrets" },
	membership_types: { kind: "non_member_pii", note: "Product catalogue" },
	memberships: { kind: "purge_on_member_delete", note: "End membership rows for member" },
	membership_history: { kind: "purge_on_member_delete", note: "History via membership ids" },
	custom_field_defs: { kind: "non_member_pii", note: "Field definitions" },
	custom_field_values: { kind: "purge_on_member_delete", note: "Member entity values" },
	groups: { kind: "non_member_pii", note: "Community groups" },
	group_members: { kind: "purge_on_member_delete", note: "Member group membership" },
	group_type_rules: { kind: "non_member_pii", note: "Group tier rules" },
	events: { kind: "non_member_pii", note: "Events" },
	event_access: { kind: "non_member_pii", note: "Event access rules" },
	ticket_types: { kind: "non_member_pii", note: "Ticket types" },
	event_registrations: {
		kind: "anonymise_on_member_delete",
		note: "Clear member_id / guest PII; keep attendance counts",
	},
	event_registration_sends: { kind: "purge_on_member_delete", note: "Reminder sends per registration" },
	calendar_tokens: { kind: "purge_on_member_delete", note: "Personal feed tokens" },
	forum_threads: { kind: "purge_on_member_delete", note: "Delete threads authored by member" },
	forum_posts: { kind: "purge_on_member_delete", note: "Delete posts authored by member" },
	forum_reports: { kind: "purge_on_member_delete", note: "Reports filed by member" },
	forum_moderation_log: {
		kind: "anonymise_on_member_delete",
		note: "Drop actor rows for deleted member only",
	},
	thread_follows: { kind: "purge_on_member_delete", note: "Notification follows" },
	announcements: { kind: "non_member_pii", note: "Site announcements; created_by cleared separately" },
	segments: { kind: "non_member_pii", note: "Marketing segments" },
	subscribers: { kind: "purge_on_member_delete", note: "Newsletter row matched by member email" },
	campaigns: { kind: "non_member_pii", note: "Email campaigns" },
	deliveries: { kind: "purge_on_member_delete", note: "Campaign delivery rows" },
	email_suppressions: { kind: "non_member_pii", note: "Global suppression list by email" },
	email_webhook_events: { kind: "non_member_pii", note: "Provider webhook idempotency" },
	consents: { kind: "purge_on_member_delete", note: "Marketing consent log" },
	email_templates: { kind: "non_member_pii", note: "System templates" },
	scheduled_jobs: { kind: "non_member_pii", note: "Internal job queue" },
	payments: {
		kind: "anonymise_on_member_delete",
		note: "Clear member_id; retain financial record",
	},
	payment_events: { kind: "non_member_pii", note: "Stripe audit payloads" },
	audit_log: {
		kind: "anonymise_on_member_delete",
		note: "Null actor; scrub member entity snapshots",
	},
	data_requests: { kind: "purge_on_member_delete", note: "GDPR request queue" },
	import_jobs: { kind: "anonymise_on_member_delete", note: "Clear created_by when member deleted" },
	pages: { kind: "non_member_pii", note: "CMS pages" },
	navigation: { kind: "non_member_pii", note: "Public nav JSON" },
	schema_migrations: { kind: "non_member_pii", note: "Migration bookkeeping" },
	auth_tokens: { kind: "purge_on_member_delete", note: "Email verify / password reset tokens" },
	email_send_log: { kind: "purge_on_member_delete", note: "Dev transport log by email" },
	membership_reminder_sends: { kind: "purge_on_member_delete", note: "Renewal reminder sends" },
	preference_tokens: { kind: "purge_on_member_delete", note: "Unsubscribe / newsletter tokens" },
};

export function listUserTableNamesFromSqlite(sqlite: { prepare: (sql: string) => { all: () => { name: string }[] } }): string[] {
	const rows = sqlite
		.prepare(
			`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`,
		)
		.all() as { name: string }[];
	return rows.map((r) => r.name);
}

export function assertGdprRegistryCoversAllTables(tableNames: string[]): void {
	const missing = tableNames.filter((t) => GDPR_TABLE_REGISTRY[t] == null);
	if (missing.length > 0) {
		throw new Error(
			`GDPR registry missing tables: ${missing.join(", ")}. Update gdpr-table-registry.ts.`,
		);
	}
	const extra = Object.keys(GDPR_TABLE_REGISTRY).filter((t) => !tableNames.includes(t));
	if (extra.length > 0) {
		throw new Error(`GDPR registry has unknown tables: ${extra.join(", ")}`);
	}
}