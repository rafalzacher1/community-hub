import { SetupAbortedError } from "./errors.mjs";

/** Flags that would enable paid / billable Cloudflare products beyond free-tier defaults. */
const PAID_ENABLE_FLAGS = [
	"SETUP_ENABLE_WORKERS_PAID",
	"SETUP_ENABLE_PAID_D1",
	"SETUP_ENABLE_QUEUES",
	"SETUP_ENABLE_LOAD_BALANCING",
];

/**
 * Stop before any step that would bill or upgrade the account unexpectedly.
 * @param {{ log: (msg: string) => void, dryRun: boolean }} ctx
 */
export function assertFreeTierGuard(ctx) {
	for (const flag of PAID_ENABLE_FLAGS) {
		if (process.env[flag] === "yes" || process.env[flag] === "true") {
			throw new SetupAbortedError(
				`Billing guard: ${flag} is set. This project uses free-tier Workers/D1/KV/R2 only. Unset ${flag} or document a deliberate paid upgrade outside setup.`,
			);
		}
	}
	ctx.log(
		"Billing guard: using free-tier Workers, D1, KV, and R2 only (no paid add-ons requested).",
	);
}