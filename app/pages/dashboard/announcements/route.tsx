import { Form, useLoaderData, useActionData } from "react-router";
import type { Route } from "./+types/route";
import {
	requireSiteOrGroupAdminAction,
	type DbSessionContext,
} from "../../../lib/auth.server";
import { readAuditEnv, AuditAction, writeAuditFromRequest } from "../../../lib/audit.server";
import {
	assertCanManageAnnouncementAudience,
	createAnnouncement,
	listAnnouncementsForAdmin,
} from "../../../lib/comms/announcements.server";
import type { AnnouncementAudience } from "../../../lib/comms/announcements.types";

export function meta() {
	return [{ title: "Announcements" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { permissionUser } = await requireSiteOrGroupAdminAction(
		request,
		context as DbSessionContext,
		"create_announcement",
	);
	const db = context.cloudflare.env.DB;
	let items = await listAnnouncementsForAdmin(db);
	if (permissionUser.site_role !== "site_admin") {
		const adminGroups = new Set(
			Object.entries(permissionUser.group_roles)
				.filter(([, role]) => role === "admin")
				.map(([gid]) => gid),
		);
		items = items.filter(
			(a) =>
				a.audience.type === "group" && adminGroups.has(String(a.audience.groupId)),
		);
	}
	return { items };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser, permissionUser } = await requireSiteOrGroupAdminAction(
		request,
		context as DbSessionContext,
		"create_announcement",
	);
	const form = await request.formData();
	const title = String(form.get("title") ?? "").trim();
	const bodyMd = String(form.get("bodyMd") ?? "").trim();
	const audienceType = String(form.get("audienceType") ?? "all_members");
	let audience: AnnouncementAudience;
	if (audienceType === "public" && permissionUser.site_role === "site_admin") {
		audience = { type: "public" };
	} else if (audienceType === "group") {
		audience = { type: "group", groupId: Number(form.get("groupId")) };
	} else if (audienceType === "tier") {
		audience = {
			type: "membership_tier",
			membershipTypeId: Number(form.get("membershipTypeId")),
		};
	} else {
		audience = { type: "all_members" };
	}
	if (!title || !bodyMd) return { ok: false as const, error: "Title and body required." };
	if (!assertCanManageAnnouncementAudience(permissionUser, audience)) {
		return { ok: false as const, error: "Forbidden audience." };
	}
	const db = context.cloudflare.env.DB;
	const publishedAt = new Date().toISOString();
	const id = await createAnnouncement(
		db,
		{
			title,
			bodyMd,
			audience,
			pinned: form.get("pinned") === "on",
			publishedAt,
			expiresAt: form.get("expiresAt")
				? String(form.get("expiresAt"))
				: null,
		},
		dbUser.id,
	);
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId: dbUser.id,
			action: AuditAction.ANNOUNCEMENT_CREATED,
			entityType: "announcement",
			entityId: id,
			after: { title, audience },
		},
		readAuditEnv(context.cloudflare.env),
	);
	return { ok: true as const };
}

export default function DashboardAnnouncementsPage() {
	const { items } = useLoaderData<typeof loader>();
	const actionData = useActionData<typeof action>();
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-10 lg:mx-0">
				<div>
					<h1 className="text-2xl font-semibold text-gray-900">Announcements</h1>
					<p className="mt-2 text-sm text-gray-600">
						Create in-app announcements. Updates are audit-logged.
					</p>
				</div>
				<Form method="post" className="space-y-4 rounded-lg border border-gray-200 p-4">
					<h2 className="text-sm font-semibold text-gray-900">New announcement</h2>
					<input
						name="title"
						placeholder="Title"
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
						required
					/>
					<textarea
						name="bodyMd"
						placeholder="Markdown body"
						rows={4}
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
						required
					/>
					<label className="block text-sm text-gray-700">
						Audience
						<select name="audienceType" className="mt-1 block w-full rounded-md border-gray-300 text-sm">
							<option value="all_members">All members</option>
							<option value="public">Public</option>
							<option value="tier">Membership tier (type id)</option>
							<option value="group">Group (id)</option>
						</select>
					</label>
					<input
						name="membershipTypeId"
						placeholder="Tier type id (when tier audience)"
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
					<input
						name="groupId"
						placeholder="Group id (when group audience)"
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
					<label className="flex items-center gap-2 text-sm">
						<input type="checkbox" name="pinned" /> Pin to top
					</label>
					<input
						type="datetime-local"
						name="expiresAt"
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
					<button
						type="submit"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white"
					>
						Publish
					</button>
					{actionData && "error" in actionData ? (
						<p className="text-sm text-red-600">{actionData.error}</p>
					) : null}
					{actionData && "ok" in actionData && actionData.ok ? (
						<p className="text-sm text-green-700">Created.</p>
					) : null}
				</Form>
				<section>
					<h2 className="text-sm font-semibold text-gray-900">Existing</h2>
					<ul className="mt-3 space-y-2 text-sm text-gray-700">
						{items.map((a) => (
							<li key={a.id}>
								{a.pinned ? "📌 " : ""}
								{a.title}{" "}
								<span className="text-gray-500">({a.audience.type})</span>
							</li>
						))}
					</ul>
				</section>
			</div>
		</main>
	);
}