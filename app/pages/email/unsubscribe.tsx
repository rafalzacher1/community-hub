import type { Route } from "./+types/unsubscribe";
import { allowPublicContent, type DbSessionContext } from "../../lib/auth.server";
import { processMarketingUnsubscribe } from "../../lib/comms/unsubscribe.server";

export function meta() {
	return [{ title: "Unsubscribe" }, { name: "robots", content: "noindex" }];
}

async function runUnsubscribe(
	request: Request,
	context: Route.LoaderArgs["context"],
	token: string,
): Promise<{ ok: boolean; email?: string; code?: string }> {
	if (!token) return { ok: false, code: "missing" };
	const db = context.cloudflare.env.DB;
	const result = await processMarketingUnsubscribe(db, token, context.cloudflare.env);
	if (!result.ok) return { ok: false, code: result.code };
	return { ok: true, email: result.email };
}

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent("view_public");
	const url = new URL(request.url);
	const token = url.searchParams.get("token")?.trim() ?? "";
	const result = await runUnsubscribe(request, context, token);
	return result;
}

export async function action({ context, request }: Route.ActionArgs) {
	allowPublicContent("view_public");
	const url = new URL(request.url);
	let token = url.searchParams.get("token")?.trim() ?? "";
	const contentType = request.headers.get("content-type") ?? "";
	if (contentType.includes("application/x-www-form-urlencoded")) {
		const form = await request.formData();
		if (form.get("List-Unsubscribe") === "One-Click") {
			token = token || String(form.get("token") ?? "").trim();
		}
	}
	const result = await runUnsubscribe(request, context, token);
	if (request.headers.get("accept")?.includes("application/json")) {
		return Response.json(result, { status: result.ok ? 200 : 400 });
	}
	return result;
}

export default function UnsubscribePage({ loaderData }: Route.ComponentProps) {
	const data = loaderData as { ok: boolean; email?: string; code?: string };
	if (!data.ok) {
		return (
			<main className="mx-auto max-w-lg px-6 py-16">
				<h1 className="text-xl font-semibold text-gray-900">Unsubscribe</h1>
				<p className="mt-4 text-gray-600">
					This unsubscribe link is invalid or has expired.
				</p>
			</main>
		);
	}
	return (
		<main className="mx-auto max-w-lg px-6 py-16">
			<h1 className="text-xl font-semibold text-gray-900">You’re unsubscribed</h1>
			<p className="mt-4 text-gray-600">
				{data.email
					? `${data.email} will no longer receive marketing emails from us.`
					: "You will no longer receive marketing emails from us."}
			</p>
		</main>
	);
}