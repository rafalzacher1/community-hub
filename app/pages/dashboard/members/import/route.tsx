import { Form, useActionData, useLoaderData } from "react-router";
import type { Route } from "./+types/route";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../../lib/audit.server";
import { requireCanDashboard, type DbSessionContext } from "../../../../lib/auth.server";
import { listMemberProfileFieldDefs } from "../../../../lib/custom-fields/defs.server";
import {
	commitMemberCsvImport,
	previewMemberCsvImport,
	suggestColumnMapping,
	type ColumnMapping,
	type DuplicatePolicy,
} from "../../../../lib/members/member-csv-import.server";

export function meta() {
	return [{ title: "Import members (CSV)" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "site_admin_operations");
	const defs = await listMemberProfileFieldDefs(context.cloudflare.env.DB);
	return { customFields: defs.map((d) => ({ key: d.key, label: d.label })) };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser } = await requireCanDashboard(
		request,
		context as DbSessionContext,
		"site_admin_operations",
	);
	const db = context.cloudflare.env.DB;
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	const csvText = String(form.get("csvText") ?? "");
	const duplicatePolicy = (String(form.get("duplicatePolicy") ?? "skip") ||
		"skip") as DuplicatePolicy;
	let mapping: ColumnMapping = {};
	try {
		const raw = String(form.get("mappingJson") ?? "{}");
		mapping = JSON.parse(raw) as ColumnMapping;
	} catch {
		mapping = {};
	}

	if (!csvText.trim()) {
		return { ok: false as const, error: "CSV content is required." };
	}

	if (intent === "dry_run") {
		const preview = await previewMemberCsvImport(db, csvText, mapping, duplicatePolicy);
		return {
			ok: true as const,
			mode: "preview" as const,
			preview,
			suggested: suggestColumnMapping(
				preview.headers,
				await listMemberProfileFieldDefs(db),
			),
		};
	}

	if (intent === "commit") {
		const result = await commitMemberCsvImport(db, csvText, mapping, duplicatePolicy);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.MEMBER_CSV_IMPORTED,
				entityType: "member_import",
				entityId: null,
				after: {
					duplicatePolicy,
					applied: result.applied,
					summary: result.summary,
					errorCount: result.errors.length,
				},
			},
			readAuditEnv(context.cloudflare.env),
		);
		return { ok: true as const, mode: "commit" as const, result };
	}

	return { ok: false as const, error: "Unknown action." };
}

export default function MemberCsvImportPage({
	loaderData,
}: Route.ComponentProps) {
	const actionData = useActionData<typeof action>();
	const { customFields } = loaderData;

	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-6">
				<h1 className="text-2xl font-semibold text-gray-900">Import members (CSV)</h1>
				<p className="text-sm text-gray-600">
					Upload or paste RFC-4180 CSV. Run a dry-run preview before committing. Imported
					members receive a blocked password until they use password reset.
				</p>
				{actionData && !actionData.ok && (
					<p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{actionData.error}</p>
				)}
				<Form method="post" className="space-y-4">
					<textarea
						name="csvText"
						rows={12}
						className="w-full rounded-md border border-gray-300 font-mono text-xs"
						placeholder="email,first_name,last_name,membership_type&#10;a@example.com,Ada,Lovelace,standard"
					/>
					<label className="block text-sm">
						Duplicate policy
						<select name="duplicatePolicy" className="mt-1 block w-full rounded-md border px-2 py-1">
							<option value="skip">Skip existing</option>
							<option value="update">Update existing</option>
							<option value="error">Error on existing</option>
						</select>
					</label>
					<input type="hidden" name="mappingJson" value="{}" />
					<div className="flex gap-2">
						<button
							type="submit"
							name="intent"
							value="dry_run"
							className="rounded-md bg-gray-800 px-3 py-2 text-sm font-semibold text-white"
						>
							Dry-run preview
						</button>
						<button
							type="submit"
							name="intent"
							value="commit"
							className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
						>
							Commit import
						</button>
					</div>
				</Form>
				{customFields.length > 0 && (
					<p className="text-xs text-gray-500">
						Custom fields may be mapped via headers matching:{" "}
						{customFields.map((f) => f.key).join(", ")}
					</p>
				)}
				{actionData?.ok && actionData.mode === "preview" && (
					<div className="rounded-md border border-gray-200 p-4 text-sm">
						<p>
							To create: {actionData.preview.summary.create} · To update:{" "}
							{actionData.preview.summary.update} · Skipped:{" "}
							{actionData.preview.summary.skip} · Errors:{" "}
							{actionData.preview.summary.error}
						</p>
						{actionData.preview.errors.length > 0 && (
							<pre className="mt-2 max-h-48 overflow-auto rounded bg-gray-50 p-2 text-xs">
								{actionData.preview.errorReportCsv}
							</pre>
						)}
					</div>
				)}
				{actionData?.ok && actionData.mode === "commit" && (
					<p className="text-sm text-green-800">
						Created {actionData.result.applied.created}, updated{" "}
						{actionData.result.applied.updated}.
					</p>
				)}
			</div>
		</main>
	);
}