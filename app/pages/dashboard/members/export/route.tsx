import type { Route } from "./+types/route";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../../lib/audit.server";
import { requireCanDashboard, type DbSessionContext } from "../../../../lib/auth.server";
import { parseAdminDirectoryQuery } from "../../../../lib/members/admin-directory-query.server";
import { buildMemberExportCsv } from "../../../../lib/members/member-csv-export.server";

export function meta() {
	return [{ title: "Export members (CSV)" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	const db = context.cloudflare.env.DB;
	const query = parseAdminDirectoryQuery(new URL(request.url));
	const { csv, rowCount } = await buildMemberExportCsv(db, query);
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.MEMBER_CSV_EXPORTED,
			entityType: "member_export",
			entityId: null,
			after: { format: "csv", filters: query, rowCount },
		},
		readAuditEnv(context.cloudflare.env),
	);
	return new Response(csv, {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": 'attachment; filename="members-export.csv"',
		},
	});
}

export default function MemberCsvExportRoute() {
	return null;
}