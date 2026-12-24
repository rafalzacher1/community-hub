import type { Route } from "./+types/gdpr.export";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { requireMembersAreaDashboard, type DbSessionContext } from "../lib/auth.server";
import {
	buildMemberDataExport,
	exportContainsForbiddenSecrets,
	memberExportToCsv,
	memberExportToJson,
} from "../lib/gdpr/member-data-export.server";
import { apiRouteHeaders } from "../lib/api-route.server";

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"download_data_request_deletion",
	);
	const url = new URL(request.url);
	const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
	const db = context.cloudflare.env.DB;
	const data = await buildMemberDataExport(db, dbUser.id);
	if (!data) throw new Response("Not found", { status: 404 });
	if (exportContainsForbiddenSecrets(data)) {
		throw new Response("Export blocked", { status: 500 });
	}
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.GDPR_DATA_EXPORTED,
			entityType: "member",
			entityId: dbUser.id,
			after: { format },
		},
		readAuditEnv(context.cloudflare.env),
	);
	if (format === "csv") {
		const csv = memberExportToCsv(data);
		return new Response(csv, {
			headers: {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": 'attachment; filename="my-data.csv"',
			},
		});
	}
	return new Response(memberExportToJson(data), {
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Content-Disposition": 'attachment; filename="my-data.json"',
		},
	});
}

export const headers = apiRouteHeaders;

export default function GdprExportRoute() {
	return null;
}