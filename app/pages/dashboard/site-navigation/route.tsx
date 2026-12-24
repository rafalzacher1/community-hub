import { Form, useActionData } from "react-router";
import type { Route } from "./+types/route";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../lib/audit.server";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { loadNavigationJson, savePublicNavigation } from "../../../lib/cms/navigation.server";
import type { PublicNavLink } from "../../../lib/cms/public-pages.server";

export function meta() {
	return [{ title: "Public navigation" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "site_admin_operations");
	const links = await loadNavigationJson(context.cloudflare.env.DB);
	return { links };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	const form = await request.formData();
	const raw = String(form.get("linksJson") ?? "[]");
	let links: PublicNavLink[] = [];
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (Array.isArray(parsed)) {
			links = parsed
				.map((item) => {
					if (!item || typeof item !== "object") return null;
					const o = item as Record<string, unknown>;
					const label = String(o.label ?? "").trim();
					const href = String(o.href ?? "").trim();
					if (!label || !href.startsWith("/")) return null;
					return { label, href };
				})
				.filter((x): x is PublicNavLink => x != null);
		}
	} catch {
		return { ok: false, error: "Invalid JSON" };
	}
	const db = context.cloudflare.env.DB;
	await savePublicNavigation(db, links);
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.NAVIGATION_UPDATED,
			entityType: "navigation",
			entityId: null,
			after: { count: links.length },
		},
		readAuditEnv(context.cloudflare.env),
	);
	return { ok: true, message: "Navigation saved." };
}

export default function SiteNavigationRoute({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<typeof action>();
	const initial = JSON.stringify(loaderData.links, null, 2);
	return (
		<main className="mx-auto max-w-2xl px-4 py-12">
			<h1 className="text-2xl font-semibold text-gray-900">Public site navigation</h1>
			<p className="mt-2 text-sm text-gray-600">
				Links appear in the public header (href must start with /, typically /p/your-slug for CMS
				pages).
			</p>
			{actionData?.message ? (
				<p className="mt-4 text-sm text-green-700">{actionData.message}</p>
			) : null}
			{actionData?.error ? (
				<p className="mt-4 text-sm text-red-600">{actionData.error}</p>
			) : null}
			<Form method="post" className="mt-6 space-y-4">
				<label className="block text-sm font-medium text-gray-900">
					Links JSON array
					<textarea
						name="linksJson"
						rows={12}
						defaultValue={initial}
						className="mt-2 block w-full rounded-md border-gray-300 font-mono text-sm shadow-sm"
					/>
				</label>
				<button
					type="submit"
					className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
				>
					Save navigation
				</button>
			</Form>
		</main>
	);
}