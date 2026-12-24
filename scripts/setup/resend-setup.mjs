/**
 * @param {string} apiKey
 * @param {string} domainName
 * @param {(url: string, init?: RequestInit) => Promise<Response>} [fetchImpl]
 */
export async function fetchResendDomainDnsRecords(apiKey, domainName, fetchImpl = fetch) {
	const res = await fetchImpl("https://api.resend.com/domains", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${apiKey}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({ name: domainName }),
	});
	if (!res.ok) {
		const text = await res.text();
		return {
			ok: false,
			error: `Resend domain API ${res.status}: ${text.slice(0, 300)}`,
			records: [],
		};
	}
	const data = await res.json();
	const records = Array.isArray(data.records) ? data.records : [];
	return { ok: true, domainId: data.id, records };
}

/**
 * @param {ReturnType<import('./wrangler-exec.mjs').createWranglerClient>} client
 * @param {{ dryRun: boolean, log: (msg: string) => void, fetchImpl?: typeof fetch, ask?: (q: string) => Promise<string> }} ctx
 */
export async function setupResendOptional(client, ctx) {
	const skip =
		process.env.SETUP_SKIP_RESEND === "yes" ||
		(!process.env.SETUP_RESEND_API_KEY?.trim() && !process.env.RESEND_API_KEY?.trim());
	if (skip) {
		ctx.log("[skip] Resend (set SETUP_RESEND_API_KEY to enable transactional email).");
		return;
	}
	const apiKey =
		process.env.SETUP_RESEND_API_KEY?.trim() ?? process.env.RESEND_API_KEY?.trim() ?? "";
	if (ctx.dryRun) {
		ctx.log("[plan] Would store RESEND_API_KEY via wrangler secret put (value not printed).");
		if (process.env.SETUP_RESEND_DOMAIN?.trim()) {
			ctx.log(
				`[plan] Would register domain ${process.env.SETUP_RESEND_DOMAIN} and print SPF/DKIM/DMARC DNS records.`,
			);
		}
		return;
	}
	ctx.log("Storing RESEND_API_KEY (not printed)…");
	client.secretPut("RESEND_API_KEY", apiKey, { dryRun: false });

	const domain = process.env.SETUP_RESEND_DOMAIN?.trim();
	if (!domain) {
		ctx.log(
			"Resend: set SETUP_RESEND_DOMAIN to register a sending domain and print DNS records (SPF, DKIM, DMARC).",
		);
		return;
	}

	const result = await fetchResendDomainDnsRecords(apiKey, domain, ctx.fetchImpl);
	if (!result.ok) {
		ctx.log(`Resend domain step skipped: ${result.error}`);
		ctx.log(
			"Manual DNS (typical): add Resend SPF/DKIM from https://resend.com/docs/dashboard/domains/introduction",
		);
		return;
	}
	ctx.log(`Resend domain registered (${result.domainId ?? domain}). Add these DNS records:`);
	if (result.records.length === 0) {
		ctx.log("  (No records returned — check the Resend dashboard for SPF, DKIM, and DMARC.)");
	} else {
		for (const rec of result.records) {
			const type = rec.record ?? rec.type ?? "TXT";
			const name = rec.name ?? "@";
			const value = rec.value ?? "";
			ctx.log(`  ${type}  ${name}  →  ${value}`);
		}
	}
	ctx.log("After DNS propagates, verify the domain in the Resend dashboard before sending production mail.");
}