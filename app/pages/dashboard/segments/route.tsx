import { Form, useLoaderData, useActionData } from "react-router";
import type { Route } from "./+types/route";
import {
	requireSiteOrGroupAdminAction,
	type DbSessionContext,
} from "../../../lib/auth.server";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../lib/audit.server";
import {
	countSegmentRecipients,
	createSegment,
	listSegments,
} from "../../../lib/comms/segments.server";
import type { SegmentRules } from "../../../lib/comms/segments.types";

export function meta() {
	return [{ title: "Segments" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireSiteOrGroupAdminAction(
		request,
		context as DbSessionContext,
		"manage_segments",
	);
	const db = context.cloudflare.env.DB;
	const items = await listSegments(db);
	return { items };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser } = await requireSiteOrGroupAdminAction(
		request,
		context as DbSessionContext,
		"manage_segments",
	);
	const form = await request.formData();
	if (form.get("intent") === "preview") {
		const typeId = Number(form.get("membershipTypeId") ?? 0);
		const rules: SegmentRules = {
			membershipTypeIds: Number.isInteger(typeId) && typeId > 0 ? [typeId] : undefined,
			includeNewsletterSubscribers: form.get("includeSubscribers") === "on",
		};
		const count = await countSegmentRecipients(context.cloudflare.env.DB, rules);
		return { preview: count };
	}
	const name = String(form.get("name") ?? "").trim();
	const typeId = Number(form.get("membershipTypeId") ?? 0);
	const rules: SegmentRules = {
		membershipTypeIds: Number.isInteger(typeId) && typeId > 0 ? [typeId] : undefined,
		includeNewsletterSubscribers: form.get("includeSubscribers") === "on",
	};
	if (!name) return { ok: false as const, error: "Name required" };
	const db = context.cloudflare.env.DB;
	const id = await createSegment(db, name, rules, dbUser.id);
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.SEGMENT_CREATED,
			entityType: "segment",
			entityId: id,
			after: { name, rules },
		},
		readAuditEnv(context.cloudflare.env),
	);
	return { ok: true as const };
}

export default function DashboardSegmentsPage() {
	const { items } = useLoaderData<typeof loader>();
	const actionData = useActionData<typeof action>();
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-10 lg:mx-0">
				<h1 className="text-2xl font-semibold text-gray-900">Audience segments</h1>
				<Form method="post" className="space-y-3 rounded-lg border border-gray-200 p-4">
					<input type="hidden" name="intent" value="create" />
					<input
						name="name"
						placeholder="Segment name"
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
						required
					/>
					<input
						name="membershipTypeId"
						placeholder="Filter by membership type id (optional)"
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
					<label className="flex items-center gap-2 text-sm">
						<input type="checkbox" name="includeSubscribers" />
						Include confirmed newsletter subscribers
					</label>
					<button
						type="submit"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
					>
						Save segment
					</button>
				</Form>
				<Form method="post" className="space-y-3 rounded-lg border border-dashed border-gray-300 p-4">
					<input type="hidden" name="intent" value="preview" />
					<p className="text-sm text-gray-600">Preview recipient count (marketing opt-in only)</p>
					<input
						name="membershipTypeId"
						placeholder="Membership type id"
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
					<label className="flex items-center gap-2 text-sm">
						<input type="checkbox" name="includeSubscribers" />
						Include newsletter subscribers
					</label>
					<button
						type="submit"
						className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-gray-300"
					>
						Preview count
					</button>
					{actionData && "preview" in actionData && actionData.preview ? (
						<p className="text-sm text-gray-900">
							{actionData.preview.total} recipients ({actionData.preview.members} members,{" "}
							{actionData.preview.subscribers} subscribers)
						</p>
					) : null}
				</Form>
				<ul className="text-sm text-gray-700">
					{items.map((s) => (
						<li key={s.id}>
							{s.name}{" "}
							<span className="text-gray-500">#{s.id}</span>
						</li>
					))}
				</ul>
			</div>
		</main>
	);
}