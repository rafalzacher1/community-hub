import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { issueAuthToken, readTokenPepper } from "../app/lib/auth-tokens.server";
import { sendCampaignTestToAdmin } from "../app/lib/comms/campaign-delivery.server";
import { createMarketingCampaignDraft } from "../app/lib/comms/campaigns.server";
import { checkInByToken } from "../app/lib/events/checkin.server";
import { memberRsvp } from "../app/lib/events/rsvp.server";
import type { EventRow } from "../app/lib/events/types";
import { createThreadWithPost } from "../app/lib/forum/threads.server";
import { applyModerationAction } from "../app/lib/forum/moderation.server";
import {
	buildMemberDataExport,
	exportContainsForbiddenSecrets,
} from "../app/lib/gdpr/member-data-export.server";
import { deleteOrAnonymiseMember } from "../app/lib/gdpr/delete-member.server";
import { setMailTransportForTests } from "../app/lib/mail/send.server";
import { approvePendingMembership } from "../app/lib/services/membership-approval.server";
import { signupWithMembershipType, verifyEmailToken } from "../app/lib/services/signup-flow.server";
import {
	setStripeCheckoutTransportForTests,
	sandboxStripeCheckoutTransport,
} from "../app/lib/payments/stripe-transport.server";
import { startPaidMembershipCheckout } from "../app/lib/payments/checkout.server";
import { sqliteAsD1 } from "./helpers/sqlite-d1";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function applyFullSchema(sqlite: DatabaseSync): void {
	sqlite.exec(readFileSync(join(REPO_ROOT, "schema.sql"), "utf8"));
}

const mockRequest = new Request("https://test.example/register");

describe("v1 main journeys (sqlite integration)", () => {
	let sqlite: DatabaseSync;
	let db: D1Database;
	const env = { AUTH_TOKEN_PEPPER: "test-pepper" };

	beforeEach(() => {
		sqlite = new DatabaseSync(":memory:");
		applyFullSchema(sqlite);
		db = sqliteAsD1(sqlite);
		const now = new Date().toISOString();
		sqlite
			.prepare(
				`INSERT INTO membership_types (name, slug, description, requires_approval, is_public, price_minor, currency, sort_order)
         VALUES ('Prospective', 'prospective', '', 1, 1, NULL, 'GBP', 1),
                ('Paid', 'paid', '', 0, 1, 1000, 'GBP', 2)`,
			)
			.run();
		sqlite
			.prepare(
				`INSERT INTO email_templates (key, subject, body_md) VALUES ('payment_receipt', 'Receipt', 'Thanks')`,
			)
			.run();
		sqlite
			.prepare(
				`INSERT INTO members (id, email, password_hash, site_role, account_status, created_at, updated_at) VALUES (99, 'admin@test.local', 'hash', 'site_admin', 'active', ?, ?)`,
			)
			.run(now, now);
		setMailTransportForTests({
			send: vi.fn().mockResolvedValue({ ok: true, messageId: "test" }),
		});
		setStripeCheckoutTransportForTests(sandboxStripeCheckoutTransport);
	});

	afterEach(() => {
		setMailTransportForTests(null);
		setStripeCheckoutTransportForTests(null);
		sqlite.close();
	});

	it("signup → verify → admin approval → free renewal checkout", async () => {
		const typeId = Number(
			(sqlite.prepare(`SELECT id FROM membership_types WHERE slug = 'prospective'`).get() as { id: number })
				.id,
		);
		const signup = await signupWithMembershipType(db, env, mockRequest, {
			email: "newmember@test.local",
			password: "validpassword12",
			firstName: "New",
			lastName: "Member",
			membershipTypeId: typeId,
			body: {},
		});
		expect(signup.ok).toBe(true);
		const memberId = Number(
			(sqlite.prepare(`SELECT id FROM members WHERE email = ?`).get("newmember@test.local") as { id: number })
				.id,
		);
		const pepper = readTokenPepper(env);
		const { raw } = await issueAuthToken(db, memberId, "email_verify", 3600, pepper, { typeId });
		const verified = await verifyEmailToken(db, env, raw);
		expect(verified.ok).toBe(true);
		if (!verified.ok) return;
		expect(verified.outcome).toBe("pending_approval");

		const ms = sqlite
			.prepare(`SELECT id FROM memberships WHERE member_id = ?`)
			.get(memberId) as { id: number };
		const approved = await approvePendingMembership(db, mockRequest, 99, Number(ms.id), {});
		expect(approved.ok).toBe(true);

		const freeTypeId = Number(
			(sqlite.prepare(`SELECT id FROM membership_types WHERE slug = 'prospective'`).get() as { id: number }).id,
		);
		sqlite
			.prepare(
				`INSERT INTO memberships (member_id, type_id, status, joined_at, created_at, updated_at)
         VALUES (?, ?, 'active', datetime('now'), datetime('now'), datetime('now'))`,
			)
			.run(memberId, freeTypeId);
		const renewal = await startPaidMembershipCheckout(db, env, {
			memberId,
			membershipId: Number(ms.id),
			email: "newmember@test.local",
			purpose: "membership_renewal",
			successUrl: "https://test.example/ok",
			cancelUrl: "https://test.example/cancel",
		});
		expect(renewal.ok && "free" in renewal && renewal.free).toBe(true);
	});

	it("RSVP waitlist → check-in → forum post → moderation → campaign test send → GDPR export/delete", async () => {
		const now = new Date().toISOString();
		sqlite
			.prepare(
				`INSERT INTO members (id, email, password_hash, site_role, account_status, email_verified_at, created_at, updated_at)
         VALUES (1, 'm@test.local', 'x', 'member', 'active', ?, ?, ?)`,
			)
			.run(now, now, now);
		sqlite
			.prepare(
				`INSERT INTO events (id, slug, title, starts_at, ends_at, capacity, waitlist_enabled, visibility, status, created_at, updated_at)
         VALUES (1, 'evt', 'Meetup', '2030-06-01T18:00:00Z', '2030-06-01T20:00:00Z', 1, 1, 'public', 'published', ?, ?)`,
			)
			.run(now, now);
		sqlite
			.prepare(`INSERT INTO members (id, email, password_hash) VALUES (2, 'b@test.local', 'hash')`)
			.run();
		const event: EventRow = {
			id: 1,
			slug: "evt",
			title: "Meetup",
			description: null,
			startsAt: "2030-06-01T18:00:00Z",
			endsAt: "2030-06-01T20:00:00Z",
			timezone: "UTC",
			location: null,
			onlineUrl: null,
			capacity: 1,
			waitlistEnabled: true,
			allowGuests: false,
			reminderHoursBefore: 24,
			visibility: "public",
			groupId: null,
			registrationOpensAt: null,
			registrationClosesAt: null,
			status: "published",
			archivedAt: null,
			createdBy: null,
			createdAt: now,
			updatedAt: now,
			tierTypeIds: [],
		};
		const first = await memberRsvp(db, event, 1, null);
		expect(first.ok).toBe(true);
		const second = await memberRsvp(db, event, 2, null);
		expect(second.ok).toBe(true);
		if (second.ok) expect(second.registration.status).toBe("waitlisted");

		sqlite
			.prepare(
				`UPDATE event_registrations SET status = 'going', checkin_token = 'tok1' WHERE member_id = 1 AND event_id = 1`,
			)
			.run();
		const checkin = await checkInByToken(db, 1, "tok1", 99);
		expect(checkin.ok).toBe(true);

		sqlite.exec(`
      INSERT INTO groups (id, name, slug, kind, visibility, join_policy, forum_enabled, created_at, updated_at)
        VALUES (1, 'G', 'g', 'group', 'members', 'open', 1, '${now}', '${now}');
    `);
		const thread = await createThreadWithPost(db, {
			groupId: 1,
			title: "Hello",
			authorId: 1,
			bodyMd: "First post",
		});
		expect(thread.ok).toBe(true);
		if (!thread.ok) return;
		const mod = await applyModerationAction(db, {
			actorId: 99,
			threadId: thread.thread.id,
			groupId: 1,
			action: "hide_post",
			postId: thread.post.id,
			reason: "test",
		});
		expect(mod.ok).toBe(true);

		sqlite
			.prepare(
				`INSERT INTO segments (id, name, rules_json, created_by, created_at, updated_at) VALUES (1, 'All', '{}', 99, ?, ?)`,
			)
			.run(now, now);
		const campaignId = await createMarketingCampaignDraft(
			db,
			{ subject: "News", bodyMd: "Body", segmentId: 1 },
			99,
		);
		const testSend = await sendCampaignTestToAdmin(db, campaignId, "admin@test.local", env, mockRequest);
		expect(testSend.ok).toBe(true);

		const exp = await buildMemberDataExport(db, 1);
		expect(exp).not.toBeNull();
		expect(exportContainsForbiddenSecrets(exp!)).toBe(false);
		const del = await deleteOrAnonymiseMember(db, 1);
		expect(del.ok).toBe(true);
	});
});