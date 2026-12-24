/**
 * @param {string[]} argv
 */
export function parseSetupArgs(argv) {
	const nonInteractive =
		argv.includes("--non-interactive") ||
		process.env.CI === "true" ||
		process.env.SETUP_NON_INTERACTIVE === "yes";
	return {
		dryRun: argv.includes("--dry-run"),
		nonInteractive,
		rotateSecrets: argv.includes("--rotate-secrets"),
	};
}

/**
 * @param {string[]} argv
 */
export function parseTeardownArgs(argv) {
	return {
		dryRun: argv.includes("--dry-run"),
		purge: argv.includes("--purge"),
		nonInteractive:
			argv.includes("--non-interactive") ||
			process.env.CI === "true" ||
			process.env.SETUP_NON_INTERACTIVE === "yes",
	};
}