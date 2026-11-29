import { Form, useLoaderData } from "react-router";
import type { Route } from "./+types/route";
import { requireCanSession, type DbSessionContext } from "../../../lib/auth.server";
import { listMemberProfileFieldDefs } from "../../../lib/custom-fields/defs.server";
import type { CustomFieldType, CustomFieldVisibility } from "../../../lib/custom-fields/types";

export function meta() {
	return [{ title: "Member custom fields" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanSession(request, context as DbSessionContext, "define_custom_fields");
	const defs = await listMemberProfileFieldDefs(context.cloudflare.env.DB);
	return { defs };
}

const TYPES: CustomFieldType[] = [
	"text",
	"long_text",
	"number",
	"date",
	"single_select",
	"multi_select",
	"checkbox",
	"url",
];

const VIS: CustomFieldVisibility[] = ["admin", "member", "directory"];

export async function action({ context, request }: Route.ActionArgs) {
	await requireCanSession(request, context as DbSessionContext, "define_custom_fields");
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	const db = context.cloudflare.env.DB;
	const { upsertMemberFieldDef, archiveMemberFieldDef } = await import(
		"../../../lib/custom-fields/defs.server"
	);
	if (intent === "archive") {
		const id = Number(form.get("id"));
		if (Number.isFinite(id)) await archiveMemberFieldDef(db, id);
		return { ok: true };
	}
	const optionsRaw = String(form.get("options") ?? "");
	const options = optionsRaw
		.split("\n")
		.map((s) => s.trim())
		.filter(Boolean);
	await upsertMemberFieldDef(db, {
		scope: "member",
		key: String(form.get("key") ?? ""),
		label: String(form.get("label") ?? ""),
		type: String(form.get("type") ?? "text") as CustomFieldType,
		options,
		required: form.get("required") === "on",
		visibility: String(form.get("visibility") ?? "member") as CustomFieldVisibility,
		sortOrder: Number(form.get("sortOrder") ?? 0),
	});
	return { ok: true };
}

export default function CustomFieldsAdmin() {
	const { defs } = useLoaderData<typeof loader>();
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-8">
				<div>
					<h2 className="text-base font-semibold text-gray-900">
						Member profile custom fields
					</h2>
					<p className="mt-1 text-sm text-gray-500">
						Definitions for member profiles only (groups, events, and membership types
						attach via the same model in later milestones).
					</p>
				</div>
				<ul className="divide-y divide-gray-100 rounded-md border border-gray-200 text-sm">
					{defs.map((d) => (
						<li key={d.id} className="flex items-center justify-between px-4 py-3">
							<span>
								<strong>{d.label}</strong> ({d.key}) — {d.type}, {d.visibility}
								{d.required ? ", required" : ""}
							</span>
							<Form method="post">
								<input type="hidden" name="intent" value="archive" />
								<input type="hidden" name="id" value={d.id} />
								<button type="submit" className="text-red-600 hover:text-red-500">
									Archive
								</button>
							</Form>
						</li>
					))}
				</ul>
				<Form method="post" className="space-y-3 rounded-md border border-gray-200 p-4">
					<h3 className="text-sm font-semibold text-gray-900">Add field</h3>
					<input
						name="key"
						placeholder="key_snake_case"
						required
						className="block w-full rounded-md border-0 py-1.5 ring-1 ring-gray-300"
					/>
					<input
						name="label"
						placeholder="Label"
						required
						className="block w-full rounded-md border-0 py-1.5 ring-1 ring-gray-300"
					/>
					<select className="block w-full rounded-md border-0 py-1.5 ring-1 ring-gray-300" name="type">
						{TYPES.map((t) => (
							<option key={t} value={t}>
								{t}
							</option>
						))}
					</select>
					<textarea
						name="options"
						placeholder="Options (one per line, for selects)"
						className="block w-full rounded-md border-0 py-1.5 ring-1 ring-gray-300"
						rows={3}
					/>
					<select
						name="visibility"
						className="block w-full rounded-md border-0 py-1.5 ring-1 ring-gray-300"
					>
						{VIS.map((v) => (
							<option key={v} value={v}>
								{v}
							</option>
						))}
					</select>
					<label className="flex items-center gap-2 text-sm">
						<input type="checkbox" name="required" /> Required
					</label>
					<input
						type="number"
						name="sortOrder"
						defaultValue={0}
						className="block w-full rounded-md border-0 py-1.5 ring-1 ring-gray-300"
					/>
					<button
						type="submit"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
					>
						Create
					</button>
				</Form>
			</div>
		</main>
	);
}