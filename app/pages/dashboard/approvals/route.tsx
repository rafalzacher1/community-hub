import { redirect } from "react-router";
import type { Route } from "./+types/route";
import type { DbSessionContext } from "../../../lib/auth.server";
import ApprovalsPage from "./ApprovalsPage";

export function meta() {
	return [{ title: "Membership approvals" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { requireCanDashboard } = await import("../../../lib/auth.server");
	const { listPendingMembershipApprovals } = await import(
		"../../../lib/membership/signup.server"
	);
	await requireCanDashboard(request, context as DbSessionContext, "approve_reject_memberships");
	const pending = await listPendingMembershipApprovals(context.cloudflare.env.DB);
	return { pending };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { requireCanDashboard } = await import("../../../lib/auth.server");
	const {
		approvePendingMembership,
		rejectPendingMembership,
	} = await import("../../../lib/services/membership-approval.server");
	const { readAuditEnv } = await import("../../../lib/audit.server");
	const { jsonResponse } = await import("../../../lib/api");

	const { dbUser: actor } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"approve_reject_memberships",
	);
	if (request.method !== "POST") {
		return jsonResponse({ error: "Method not allowed" }, 405);
	}
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	const membershipId = Number(form.get("membershipId"));
	if (!Number.isInteger(membershipId)) {
		return jsonResponse({ error: "Invalid membership" }, 400);
	}
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);

	if (intent === "approve") {
		const result = await approvePendingMembership(db, request, actor.id, membershipId, env);
		if (!result.ok) {
			return jsonResponse({ error: result.code }, result.code === "not_found" ? 404 : 409);
		}
		throw redirect("/dashboard/approvals");
	}
	if (intent === "reject") {
		const result = await rejectPendingMembership(db, request, actor.id, membershipId, env);
		if (!result.ok) {
			return jsonResponse({ error: result.code }, result.code === "not_found" ? 404 : 409);
		}
		throw redirect("/dashboard/approvals");
	}
	return jsonResponse({ error: "Unknown action" }, 400);
}

export default function ApprovalsRoute({ loaderData }: Route.ComponentProps) {
	return <ApprovalsPage pending={loaderData.pending} />;
}