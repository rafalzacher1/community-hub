import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { parseSetupArgs, parseTeardownArgs } from "../scripts/setup/args.mjs";
import { assertStripeKeysAllowed } from "../scripts/setup/stripe-keys.mjs";
import {
	ensureStripeWebhookEndpoint,
} from "../scripts/setup/stripe-webhook.mjs";
import { fetchResendDomainDnsRecords } from "../scripts/setup/resend-setup.mjs";
import { assertFreeTierGuard } from "../scripts/setup/billing-guard.mjs";
import { ensureAppSecrets, ROTATABLE_SECRETS } from "../scripts/setup/secrets.mjs";
import { verifyCloudflareTokenPermissions } from "../scripts/setup/token-verify.mjs";
import { runSetup } from "../scripts/setup/index.mjs";
import { runTeardown } from "../scripts/teardown/index.mjs";
import { MissingScopeError, SetupAbortedError } from "../scripts/setup/errors.mjs";

describe("setup args", () => {
	it("parses --dry-run, --non-interactive, --rotate-secrets", () => {
		expect(parseSetupArgs(["node", "setup", "--dry-run"]).dryRun).toBe(true);
		expect(parseSetupArgs(["node", "setup", "--non-interactive"]).nonInteractive).toBe(true);
		expect(parseSetupArgs(["node", "setup", "--rotate-secrets"]).rotateSecrets).toBe(true);
		expect(parseTeardownArgs(["node", "teardown", "--purge"]).purge).toBe(true);
	});
});

describe("Stripe setup (mocked)", () => {
	it("rejects live keys unless opted in", () => {
		expect(assertStripeKeysAllowed({ STRIPE_SECRET_KEY: "sk_live_x" }).ok).toBe(false);
		expect(
			assertStripeKeysAllowed({
				STRIPE_SECRET_KEY: "sk_live_x",
				SETUP_STRIPE_ALLOW_LIVE: "true",
			}).ok,
		).toBe(true);
	});

	it("reuses existing webhook endpoint", async () => {
		const fetchImpl = vi.fn(async () => ({
			ok: true,
			json: async () => ({
				data: [{ id: "we_1", url: "https://app.example.workers.dev/api/webhooks/stripe", secret: "whsec_x" }],
			}),
		})) as unknown as typeof fetch;
		const r = await ensureStripeWebhookEndpoint(
			"sk_test_x",
			"https://app.example.workers.dev/api/webhooks/stripe",
			fetchImpl,
		);
		expect(r.action).toBe("reuse");
		expect(fetchImpl).toHaveBeenCalledTimes(1);
	});

	it("creates webhook when missing", async () => {
		let calls = 0;
		const fetchImpl = vi.fn(async () => {
			calls += 1;
			if (calls === 1) {
				return { ok: true, json: async () => ({ data: [] }) };
			}
			return {
				ok: true,
				json: async () => ({ id: "we_new", secret: "whsec_new" }),
			};
		}) as unknown as typeof fetch;
		const r = await ensureStripeWebhookEndpoint("sk_test_x", "https://x/api/webhooks/stripe", fetchImpl);
		expect(r.action).toBe("create");
		expect(fetchImpl).toHaveBeenCalledTimes(2);
	});
});

describe("Resend DNS steps (mocked)", () => {
	it("prints DNS records from API response", async () => {
		const fetchImpl = vi.fn(async () => ({
			ok: true,
			json: async () => ({
				id: "dom_1",
				records: [
					{ type: "TXT", name: "_dmarc", value: "v=DMARC1" },
					{ type: "TXT", name: "resend._domainkey", value: "dkim-value" },
				],
			}),
		})) as unknown as typeof fetch;
		const result = await fetchResendDomainDnsRecords("re_test", "mail.example.com", fetchImpl);
		expect(result.ok).toBe(true);
		expect(result.records).toHaveLength(2);
	});
});

describe("billing guard", () => {
	const prev = process.env.SETUP_ENABLE_WORKERS_PAID;
	afterEach(() => {
		if (prev === undefined) delete process.env.SETUP_ENABLE_WORKERS_PAID;
		else process.env.SETUP_ENABLE_WORKERS_PAID = prev;
	});
	it("stops when paid flags are set", () => {
		process.env.SETUP_ENABLE_WORKERS_PAID = "yes";
		expect(() => assertFreeTierGuard({ log: () => {}, dryRun: false })).toThrow(SetupAbortedError);
	});
});

describe("rotate secrets", () => {
	it("plans rotation for all rotatable secrets in dry-run", async () => {
		const secrets: string[] = [];
		const client = {
			secretPut(name: string, _value: string, { dryRun }: { dryRun: boolean }) {
				if (!dryRun) secrets.push(name);
			},
		};
		const logs: string[] = [];
		await ensureAppSecrets(client as never, {
			dryRun: true,
			log: (m) => logs.push(m),
			rotateSecrets: true,
		});
		for (const name of ROTATABLE_SECRETS) {
			expect(logs.some((l) => l.includes(name))).toBe(true);
		}
	});
});

describe("token verify", () => {
	it("reports missing scope on 403", async () => {
		const fetchImpl = vi.fn(async () => ({
			status: 403,
			ok: false,
			text: async () => "not authorized",
		})) as unknown as typeof fetch;
		process.env.CLOUDFLARE_API_TOKEN = "test";
		await expect(verifyCloudflareTokenPermissions(fetchImpl)).rejects.toBeInstanceOf(MissingScopeError);
		delete process.env.CLOUDFLARE_API_TOKEN;
	});
});

describe("non-interactive idempotent setup (mocked wrangler)", () => {
	it("second run reuses resources and does not create duplicates", async () => {
		const calls: string[] = [];
		process.env.CLOUDFLARE_API_TOKEN = "test-token";
		const run = vi.fn((args: string[]) => {
			calls.push(args.join(" "));
			if (args[0] === "secret") {
				return { status: 0, stdout: "", stderr: "" };
			}
			if (args[0] === "d1" && args[1] === "list") {
				return {
					status: 0,
					stdout: JSON.stringify([{ name: "community_hub", uuid: "d1-id" }]),
					stderr: "",
				};
			}
			if (args[0] === "kv") {
				return {
					status: 0,
					stdout: JSON.stringify([{ title: "community-hub-session-kv", id: "kv-id" }]),
					stderr: "",
				};
			}
			if (args[0] === "r2") {
				return { status: 0, stdout: JSON.stringify([{ name: "community-hub-assets" }]), stderr: "" };
			}
			if (args[0] === "d1" && args[1] === "execute") {
				return {
					status: 0,
					stdout: "| 0005_m4_data_model.sql |\n",
					stderr: "",
				};
			}
			return { status: 0, stdout: "", stderr: "" };
		});
		const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		process.env.SETUP_SKIP_STRIPE = "yes";
		process.env.SETUP_SKIP_RESEND = "yes";
		process.env.SETUP_NON_INTERACTIVE = "yes";
		await runSetup({ dryRun: false, nonInteractive: true, run });
		const createCount = calls.filter((c) => c.includes("create")).length;
		calls.length = 0;
		await runSetup({ dryRun: false, nonInteractive: true, run });
		const createCount2 = calls.filter((c) => c.includes("create")).length;
		expect(createCount2).toBe(0);
		expect(createCount).toBe(0);
		logSpy.mockRestore();
		delete process.env.SETUP_SKIP_STRIPE;
		delete process.env.SETUP_SKIP_RESEND;
		delete process.env.SETUP_NON_INTERACTIVE;
		delete process.env.CLOUDFLARE_API_TOKEN;
	});
});

describe("teardown safety", () => {
	it("--purge dry-run plans deletes without wrangler calls", async () => {
		const run = vi.fn(() => ({ status: 0, stdout: "[]", stderr: "" }));
		const logs: string[] = [];
		await runTeardown({
			dryRun: true,
			purge: true,
			nonInteractive: true,
			run,
			log: (m) => logs.push(m),
		});
		expect(run).not.toHaveBeenCalled();
		expect(logs.some((l) => l.includes("[plan]"))).toBe(true);
	});

	it("non-interactive purge requires explicit confirm env", async () => {
		const run = vi.fn(() => ({
			status: 0,
			stdout: JSON.stringify([]),
			stderr: "",
		}));
		await expect(
			runTeardown({ dryRun: false, purge: true, nonInteractive: true, run }),
		).rejects.toBeInstanceOf(SetupAbortedError);
	});
});