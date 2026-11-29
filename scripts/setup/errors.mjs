/** Named errors for setup CLI output and tests. */

export class SetupAuthError extends Error {
  constructor() {
    super(
      "Cloudflare credentials required: run `wrangler login` or set CLOUDFLARE_API_TOKEN with account access."
    );
    this.name = "SetupAuthError";
  }
}

export class MissingScopeError extends Error {
  /** @param {string} scope Human-readable scope, e.g. "D1 Edit" */
  constructor(scope, detail = "") {
    super(
      `Missing Cloudflare API token scope: ${scope}.${detail ? ` ${detail}` : " Create a token with this permission at https://dash.cloudflare.com/profile/api-tokens."}`
    );
    this.name = "MissingScopeError";
    this.scope = scope;
  }
}

export class SetupAbortedError extends Error {
  constructor(message) {
    super(message);
    this.name = "SetupAbortedError";
  }
}

/**
 * Map wrangler stderr to a MissingScopeError when possible.
 * @param {string} stderr
 * @param {string} scope
 */
export function throwIfMissingScope(stderr, scope) {
  const s = stderr ?? "";
  if (
    /not authorized|authentication error|10000|forbidden|unauthorized/i.test(s) ||
    /required.*permission/i.test(s)
  ) {
    throw new MissingScopeError(scope, s.trim().slice(0, 200));
  }
}