import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	RENEWAL_REMINDER_RULES,
	runRenewalRemindersCron,
} from "../app/lib/membership/reminders.server";
import { setMailTransportForTests } from "../app/lib/mail/send.server";
import type { MailTransport } from "../app/lib/mail/types";

type ReminderSendRow = {
	membership_id: number;
	rule_key: string;
	period_key: string;
	email_log_id: number | null;
};

function createRemindersD1Mock() {
	const templates = new Map(
		RENEWAL_REMINDER_RULES.map((r) => [
			r.key,
			{
				subject: `Subject ${r.key}`,
				body_md: "Hello {{member_name}} {{renew_link}}",
			},
		]),
	);
	const reminderSends: ReminderSendRow[] = [];
	let emailLogId = 0;
	let memberRow = {
		id: 1,
		email: "mem@example.test",
		display_name: "Member One",
		first_name: null as string | null,
		last_name: null as string | null,
	};
	let membershipRow: {
		id: number;
		member_id: number;
		type_id: number;
		status: string;
		expires_at: string | null;
		ended_at: string | null;
	} | null = null;
	let typeName = "Monthly";

	const db = {
		prepare(sql: string) {
			const binds: unknown[] = [];
			const api = {
				bind(...args: unknown[]) {
					binds.push(...args);
					return api;
				},
				async first<T>() {
					if (sql.includes("email_templates") && sql.includes("WHERE key = ?")) {
						const key = String(binds[0]);
						const t = templates.get(key);
						if (!t) return null;
						return { subject: t.subject, body_md: t.body_md } as T;
					}
					if (sql.includes("membership_reminder_sends") && sql.includes("SELECT 1")) {
						const [mid, rule, period] = binds;
						const hit = reminderSends.some(
							(r) =>
								r.membership_id === mid &&
								r.rule_key === rule &&
								r.period_key === period,
						);
						return hit ? ({ ok: 1 } as T) : null;
					}
					return null;
				},
				async all<T>() {
					if (sql.includes("FROM memberships ms") && sql.includes("JOIN members")) {
						if (!membershipRow || membershipRow.ended_at) {
							return { results: [] as T[] };
						}
						return {
							results: [
								{
									membership_id: membershipRow.id,
									member_id: membershipRow.member_id,
									status: membershipRow.status,
									expires_at: membershipRow.expires_at,
									email: memberRow.email,
									member_name: memberRow.display_name,
									type_name: typeName,
								},
							] as T[],
						};
					}
					return { results: [] as T[] };
				},
				async run() {
					if (sql.includes("INSERT INTO email_send_log")) {
						emailLogId += 1;
						return { meta: { changes: 1, last_row_id: emailLogId } };
					}
					if (sql.includes("INSERT OR IGNORE INTO membership_reminder_sends")) {
						const [mid, rule, period, logId] = binds as [
							number,
							string,
							string,
							number | null,
						];
						const exists = reminderSends.some(
							(r) =>
								r.membership_id === mid &&
								r.rule_key === rule &&
								r.period_key === period,
						);
						if (!exists) {
							reminderSends.push({
								membership_id: mid,
								rule_key: rule,
								period_key: period,
								email_log_id: logId,
							});
							return { meta: { changes: 1 } };
						}
						return { meta: { changes: 0 } };
					}
					return { meta: { changes: 0 } };
				},
			};
			return api;
		},
	} as unknown as D1Database;

	return {
		db,
		reminderSends,
		setMembership(row: typeof membershipRow) {
			membershipRow = row;
		},
		setStatus(status: string) {
			if (membershipRow) membershipRow.status = status;
		},
	};
}

describe("runRenewalRemindersCron", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
		setMailTransportForTests(null);
	});

	it("fires each rule once at the correct offset and cron rerun sends no duplicates", async () => {
		const { db, reminderSends, setMembership, setStatus } = createRemindersD1Mock();
		const sends: string[] = [];
		const transport: MailTransport = {
			async send(_db, message) {
				sends.push(message.subject);
				return { ok: true, logId: sends.length };
			},
		};
		setMailTransportForTests(transport);

		const expiry = "2026-06-15T23:59:59.999Z";
		const expiryDay = "2026-06-15";
		setMembership({
			id: 42,
			member_id: 1,
			type_id: 1,
			status: "active",
			expires_at: expiry,
			ended_at: null,
		});

		const offsets = [
			{ days: -30, rule: "renewal_reminder_30d_before" },
			{ days: -7, rule: "renewal_reminder_7d_before" },
			{ days: 0, rule: "renewal_reminder_on_expiry" },
		] as const;

		for (const { days, rule } of offsets) {
			const [y, m, d] = expiryDay.split("-").map(Number);
			const trigger = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
			vi.setSystemTime(trigger);
			const r1 = await runRenewalRemindersCron(db, {
				asOf: trigger,
				renewBaseUrl: "https://hub.test",
			});
			expect(r1.sent, rule).toBe(1);
			const r2 = await runRenewalRemindersCron(db, {
				asOf: trigger,
				renewBaseUrl: "https://hub.test",
			});
			expect(r2.sent, rule).toBe(0);
		}

		setStatus("lapsed");
		const [y, m, d] = expiryDay.split("-").map(Number);
		const afterLapse = new Date(Date.UTC(y, m - 1, d + 7, 12, 0, 0));
		vi.setSystemTime(afterLapse);
		const lapseRun = await runRenewalRemindersCron(db, {
			asOf: afterLapse,
			renewBaseUrl: "https://hub.test",
		});
		expect(lapseRun.sent).toBe(1);
		expect(reminderSends).toHaveLength(4);
		expect(sends).toHaveLength(4);
	});
});