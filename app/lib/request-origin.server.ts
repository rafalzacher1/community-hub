/** Build absolute origin for links in outbound email (no trailing slash). */
export function buildOrigin(request: Request): string {
	const url = new URL(request.url);
	const forwarded = request.headers.get("x-forwarded-host");
	const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
	if (forwarded) {
		return `${proto}://${forwarded.split(",")[0]!.trim()}`;
	}
	return url.origin;
}