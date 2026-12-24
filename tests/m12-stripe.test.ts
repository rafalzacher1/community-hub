import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import { assertStripeKeysAllowed, isFreePrice } from "../app/lib/payments/pricing.server";
import {
	setStripeCheckoutTransportForTests,
	sandboxStripeCheckoutTransport,
} from "../app/lib/payments/stripe-transport.server";
import { startEventTicketCheckout, startPaidMembershipCheckout } from "../app/lib/payments/checkout.server";
import { processStripeWebhook } from "../app/lib/payments/stripe-webhook.server";
import { getPaymentById } from "../app/lib/payments/payments.server";
import { recordPaymentRefund } from "../app/lib/payments/refunds.server";
import { ticketRequiresPayment } from "../app/lib/events/tickets.server";
import { applyPaymentsTestSchema } from "./helpers/payments-test-schema";
import { sqliteAsD1 } from "./helpers/sqlite-d1";

function db() {
	const sqlite = new DatabaseSync(":memory:");
	applyPaymentsTestSchema(sqlite);
	return { sqlite, database: sqliteAsD1(sqlite) };
}

describe("M12 stripe guards", () => {
	it("rejects live keys unless STRIPE_ALLOW_LIVE=true", () => {
		expect(assertStripeKeysAllowed({ STRIPE_SECRET_KEY: "sk_live_x" }).ok).toBe(false);
		expect(
			assertStripeKeysAllowed({
				STRIPE_SECRET_KEY: "sk_live_x",
				STRIPE_ALLOW_LIVE: "true",
			}).ok,
		).toBe(true);
		expect(assertStripeKeysAllowed({ STRIPE_SECRET_KEY: "sk_test_x" }).ok).toBe(true);
	});

	it("treats null/zero prices as free", () => {
		expect(isFreePrice(null)).toBe(true);
		expect(isFreePrice(0)).toBe(true);
		expect(isFreePrice(100)).toBe(false);
	});
});

describe("M12 free checkout bypass", () => {
	it("never calls Stripe transport for free membership or ticket", async () => {
		const create = vi.fn();
		setStripeCheckoutTransportForTests({
			createCheckoutSession: create,
		});
		const { sqlite, database } = db();
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO members (id, email) VALUES (1, 'm@test.local');
      INSERT INTO membership_types (id, name, slug, price_minor) VALUES (1, 'Free', 'free', NULL);
      INSERT INTO memberships (id, member_id, type_id, status, joined_at, created_at, updated_at)
        VALUES (1, 1, 1, 'active', '${now}', '${now}', '${now}');
      INSERT INTO events (id, slug, title, starts_at, status) VALUES (1, 'e', 'E', '${now}', 'published');
      INSERT INTO ticket_types (id, event_id, name, price_minor) VALUES (1, 1, 'Free', 0);
    `);
		const mem = await startPaidMembershipCheckout(database, {}, {
			memberId: 1,
			membershipId: 1,
			email: "m@test.local",
			purpose: "membership_renewal",
			successUrl: "https://x/s",
			cancelUrl: "https://x/c",
		});
		expect(mem.ok && mem.free).toBe(true);
		expect(create).not.toHaveBeenCalled();
		const ticket = await startEventTicketCheckout(database, {}, {
			memberId: 1,
			eventId: 1,
			ticketTypeId: 1,
			email: "m@test.local",
			successUrl: "https://x/s",
			cancelUrl: "https://x/c",
		});
		expect(ticket.ok && ticket.free).toBe(true);
		expect(ticketRequiresPayment({ id: 1, eventId: 1, name: "P", capacity: null, memberOnly: true, priceMinor: 500, currency: "GBP" })).toBe(true);
		setStripeCheckoutTransportForTests(null);
		sqlite.close();
	});
});

describe("M12 webhook idempotency", () => {
	it("does not double-activate on replayed events", async () => {
		setStripeCheckoutTransportForTests(sandboxStripeCheckoutTransport);
		const { sqlite, database } = db();
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO members (id, email) VALUES (1, 'm@test.local');
      INSERT INTO membership_types (id, name, slug, price_minor, requires_approval) VALUES (1, 'Paid', 'paid', 1000, 0);
      INSERT INTO memberships (id, member_id, type_id, status, joined_at, created_at, updated_at)
        VALUES (1, 1, 1, 'pending', '${now}', '${now}', '${now}');
      INSERT INTO payments (id, member_id, membership_id, provider, amount_minor, currency, status, purpose, created_at, updated_at)
        VALUES (1, 1, 1, 'stripe', 1000, 'GBP', 'pending', 'membership_signup', '${now}', '${now}');
      INSERT INTO email_templates (key, subject, body_md) VALUES ('payment_receipt', 'R', 'Thanks');
    `);
		const payload = JSON.stringify({
			id: "evt_test_1",
			type: "checkout.session.completed",
			data: {
				object: {
					id: "cs_test_sandbox_1",
					metadata: { payment_id: "1", purpose: "membership_signup", membership_id: "1" },
					payment_status: "paid",
					amount_total: 1000,
					currency: "gbp",
					customer_email: "m@test.local",
				},
			},
		});
		const env = { STRIPE_WEBHOOK_SECRET: "whsec_test_sandbox_secret" };
		const r1 = await processStripeWebhook(database, payload, env, { skipSignature: true });
		const r2 = await processStripeWebhook(database, payload, env, { skipSignature: true });
		expect(r1.ok).toBe(true);
		expect(r2.ok).toBe(true);
		expect(r2.duplicate).toBe(true);
		const ms = sqlite.prepare(`SELECT status FROM memberships WHERE id = 1`).get() as { status: string };
		expect(ms.status).toBe("active");
		const pay = await getPaymentById(database, 1);
		expect(pay?.status).toBe("succeeded");
		const events = sqlite.prepare(`SELECT COUNT(*) AS c FROM payment_events`).get() as { c: number };
		expect(events.c).toBe(1);
		setStripeCheckoutTransportForTests(null);
		sqlite.close();
	});
});

describe("M12 failed payments", () => {
	it("keeps membership pending on payment failure", async () => {
		const { sqlite, database } = db();
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO memberships (id, member_id, type_id, status, created_at, updated_at)
        VALUES (1, 1, 1, 'pending', '${now}', '${now}');
      INSERT INTO payments (id, member_id, membership_id, amount_minor, currency, status, purpose, created_at, updated_at)
        VALUES (1, 1, 1, 500, 'GBP', 'pending', 'membership_signup', '${now}', '${now}');
    `);
		const payload = JSON.stringify({
			id: "evt_fail_1",
			type: "payment_intent.payment_failed",
			data: { object: { metadata: { payment_id: "1" } } },
		});
		await processStripeWebhook(database, payload, {}, { skipSignature: true });
		const ms = sqlite.prepare(`SELECT status FROM memberships WHERE id = 1`).get() as { status: string };
		expect(ms.status).toBe("pending");
		const pay = await getPaymentById(database, 1);
		expect(pay?.status).toBe("failed");
		sqlite.close();
	});
});

describe("M12 refunds", () => {
	it("records refund and audit when lapse selected", async () => {
		const { sqlite, database } = db();
		const now = new Date().toISOString();
		sqlite.exec(`
      INSERT INTO membership_types (id, name, slug, price_minor) VALUES (1, 'Paid', 'paid', 1000);
      INSERT INTO memberships (id, member_id, type_id, status, created_at, updated_at)
        VALUES (1, 1, 1, 'active', '${now}', '${now}');
      INSERT INTO payments (id, member_id, membership_id, amount_minor, currency, status, purpose, created_at, updated_at)
        VALUES (1, 1, 1, 1000, 'GBP', 'succeeded', 'membership_renewal', '${now}', '${now}');
    `);
		const res = await recordPaymentRefund(database, {
			paymentId: 1,
			amountMinor: 1000,
			reason: "test",
			lapseMembership: true,
			actorId: 99,
		});
		expect(res.ok).toBe(true);
		const pay = await getPaymentById(database, 1);
		expect(pay?.status).toBe("refunded");
		const audit = sqlite.prepare(`SELECT action FROM audit_log LIMIT 1`).get() as { action: string };
		expect(audit.action).toBe("payment.refunded");
		sqlite.close();
	});
});