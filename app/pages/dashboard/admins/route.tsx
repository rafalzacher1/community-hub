import { redirect } from "react-router";
import type { Route } from "./+types/route";
import type { DbSessionContext } from "../../../lib/auth.server";
import SiteAdminsPage from "./SiteAdminsPage";

export function meta() {
	return [{ title: "Site admins" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { requireCanDashboard } = await import("../../../lib/auth.server");
	const { listSiteAdmins, searchMembersForPromotion } = await import(
		"../../../lib/db.server"
	);
	await requireCanDashboard(request, context as DbSessionContext, "site_admin_operations");
	const db = context.cloudflare.env.DB;
	const url = new URL(request.url);
	const q = url.searchParams.get("q")?.trim() ?? "";
	const admins = await listSiteAdmins(db);
	const candidates = q.length >= 2 ? await searchMembersForPromotion(db, q) : [];
	return { admins, candidates, q };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { requireCanDashboard } = await import("../../../lib/auth.server");
	const { demoteFromSiteAdmin, promoteToSiteAdmin } = await import(
		"../../../lib/site-admins.server"
	);
	const { readAuditEnv } = await import("../../../lib/audit.server");
	const { jsonResponse } = await import("../../../lib/api");

	const { dbUser: actor } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	if (request.method !== "POST") {
		return jsonResponse({ error: "Method not allowed" }, 405);
	}
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	const memberId = Number(form.get("memberId"));
	if (!Number.isInteger(memberId)) {
		return jsonResponse({ error: "Invalid member" }, 400);
	}

	if (intent === "promote") {
		const result = await promoteToSiteAdmin(db, request, actor.id, memberId, env);
		if (!result.ok) {
			const status =
				result.code === "not_found" ? 404 : result.code === "already" ? 409 : 403;
			return jsonResponse({ error: result.code }, status);
		}
		throw redirect("/dashboard/admins");
	}

	if (intent === "demote") {
		const result = await demoteFromSiteAdmin(db, request, actor.id, memberId, env);
		if (!result.ok) {
			const status =
				result.code === "last_admin"
					? 409
					: result.code === "not_found"
						? 404
						: result.code === "already"
							? 409
							: 403;
			return jsonResponse(
				{
					error:
						result.code === "last_admin"
							? "Cannot remove the last site admin"
							: result.code,
				},
				status,
			);
		}
		throw redirect("/dashboard/admins");
	}

	return jsonResponse({ error: "Unknown action" }, 400);
}

export default function AdminsRoute({ loaderData }: Route.ComponentProps) {
	return <SiteAdminsPage {...loaderData} />;
}