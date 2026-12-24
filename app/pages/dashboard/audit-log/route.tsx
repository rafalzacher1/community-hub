import { Form, Link, useLoaderData } from "react-router";
import type { Route } from "./+types/route";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../lib/audit.server";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import {
	exportAuditLogCsv,
	listAuditLogEntries,
} from "../../../lib/audit/audit-log-read.server";

export function meta() {
	return [{ title: "Audit log" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	const db = context.cloudflare.env.DB;
	const url = new URL(request.url);
	const p = url.searchParams;
	const query = {
		actorId: p.has("actorId") ? Number(p.get("actorId")) : undefined,
		action: p.get("action") ?? undefined,
		entityType: p.get("entityType") ?? undefined,
		entityId: p.has("entityId") ? Number(p.get("entityId")) : undefined,
		from: p.get("from") ?? undefined,
		to: p.get("to") ?? undefined,
		page: p.has("page") ? Number(p.get("page")) : 1,
		pageSize: 50,
	};
	if (p.get("export") === "csv") {
		const csv = await exportAuditLogCsv(db, query);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.AUDIT_LOG_EXPORTED,
				entityType: "audit_log",
				entityId: null,
				after: { format: "csv", filters: query },
			},
			readAuditEnv(context.cloudflare.env),
		);
		return new Response(csv, {
			headers: {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": 'attachment; filename="audit-log.csv"',
			},
		});
	}
	const log = await listAuditLogEntries(db, query);
	return { log, query };
}

export default function AuditLogPage() {
	const { log, query } = useLoaderData<typeof loader>();
	const exportQs = new URLSearchParams();
	if (query.actorId != null) exportQs.set("actorId", String(query.actorId));
	if (query.action) exportQs.set("action", query.action);
	if (query.entityType) exportQs.set("entityType", query.entityType);
	if (query.entityId != null) exportQs.set("entityId", String(query.entityId));
	if (query.from) exportQs.set("from", query.from);
	if (query.to) exportQs.set("to", query.to);
	exportQs.set("export", "csv");

	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-5xl space-y-6">
				<h1 className="text-2xl font-semibold text-gray-900">Audit log</h1>
				<Form method="get" className="grid gap-2 sm:grid-cols-3">
					<input
						name="actorId"
						placeholder="Actor ID"
						defaultValue={query.actorId ?? ""}
						className="rounded border px-2 py-1 text-sm"
					/>
					<input
						name="action"
						placeholder="Action"
						defaultValue={query.action ?? ""}
						className="rounded border px-2 py-1 text-sm"
					/>
					<input
						name="entityType"
						placeholder="Entity type"
						defaultValue={query.entityType ?? ""}
						className="rounded border px-2 py-1 text-sm"
					/>
					<input
						name="entityId"
						placeholder="Entity ID"
						defaultValue={query.entityId ?? ""}
						className="rounded border px-2 py-1 text-sm"
					/>
					<input
						name="from"
						placeholder="From (ISO)"
						defaultValue={query.from ?? ""}
						className="rounded border px-2 py-1 text-sm"
					/>
					<input
						name="to"
						placeholder="To (ISO)"
						defaultValue={query.to ?? ""}
						className="rounded border px-2 py-1 text-sm"
					/>
					<button type="submit" className="rounded bg-gray-900 px-3 py-1 text-sm text-white">
						Filter
					</button>
				</Form>
				<Link
					to={`?${exportQs.toString()}`}
					className="text-sm font-semibold text-indigo-600"
					reloadDocument
				>
					Export CSV
				</Link>
				<table className="min-w-full text-sm">
					<thead>
						<tr className="border-b text-left text-gray-500">
							<th className="py-2">When</th>
							<th className="py-2">Actor</th>
							<th className="py-2">Action</th>
							<th className="py-2">Entity</th>
						</tr>
					</thead>
					<tbody>
						{log.items.map((row) => (
							<tr key={row.id} className="border-b border-gray-100">
								<td className="py-2">{row.at}</td>
								<td className="py-2">{row.actorEmail ?? row.actorId ?? "—"}</td>
								<td className="py-2">{row.action}</td>
								<td className="py-2">
									{row.entityType}
									{row.entityId != null ? ` #${row.entityId}` : ""}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</main>
	);
}