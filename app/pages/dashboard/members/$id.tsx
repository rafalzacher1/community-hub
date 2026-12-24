import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/$id";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { loadMemberAdminDetail } from "../../../lib/members/member-admin-detail.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "view_admin_directory");
	const id = Number(params.id);
	if (!Number.isInteger(id)) throw new Response("Not found", { status: 404 });
	const detail = await loadMemberAdminDetail(context.cloudflare.env.DB, id);
	if (!detail) throw new Response("Not found", { status: 404 });
	return { detail };
}

export default function AdminMemberDetailPage() {
	const { detail } = useLoaderData<typeof loader>();
	const name =
		[detail.profile.firstName, detail.profile.lastName].filter(Boolean).join(" ") ||
		detail.profile.email;
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-4xl space-y-8">
				<Link to="/dashboard/members" className="text-sm text-indigo-600">
					← Directory
				</Link>
				<h1 className="text-2xl font-semibold">{name}</h1>
				<section className="space-y-2">
					<h2 className="font-semibold">Profile</h2>
					<p className="text-sm text-gray-600">Email: {detail.profile.email}</p>
					<p className="text-sm text-gray-600">Site role: {detail.profile.siteRole}</p>
				</section>
				{detail.membership ? (
					<section>
						<h2 className="font-semibold">Membership</h2>
						<p className="text-sm">
							{detail.membership.typeName} · {detail.membership.status} · expires{" "}
							{detail.membership.expiresAt ?? "—"}
						</p>
					</section>
				) : null}
				<section>
					<h2 className="font-semibold">Groups</h2>
					<ul className="list-disc pl-5 text-sm">
						{detail.groups.map((g) => (
							<li key={g.groupId}>
								{g.name} ({g.role}, {g.status})
							</li>
						))}
					</ul>
				</section>
				<section>
					<h2 className="font-semibold">Events</h2>
					<ul className="list-disc pl-5 text-sm">
						{detail.events.map((e) => (
							<li key={e.eventId}>
								{e.eventTitle}: {e.status}
								{e.checkedInAt ? ` · checked in ${e.checkedInAt}` : ""}
							</li>
						))}
					</ul>
				</section>
				<section>
					<h2 className="font-semibold">Payments</h2>
					<ul className="list-disc pl-5 text-sm">
						{detail.payments.map((p) => (
							<li key={p.id}>
								{p.purpose ?? "payment"} {p.amountMinor / 100} {p.currency} · {p.status}
							</li>
						))}
					</ul>
				</section>
				<section>
					<h2 className="font-semibold">Marketing consents</h2>
					<ul className="list-disc pl-5 text-sm">
						{detail.consents.map((c, i) => (
							<li key={`${c.purpose}-${i}`}>
								{c.purpose}: {c.granted ? "granted" : "denied"} at {c.at}
							</li>
						))}
					</ul>
				</section>
				<section>
					<h2 className="font-semibold">Audit log</h2>
					<ul className="space-y-1 text-sm">
						{detail.auditEntries.map((a) => (
							<li key={a.id}>
								{a.at} · {a.action} · {a.entityType}
								{a.entityId != null ? ` #${a.entityId}` : ""}
							</li>
						))}
					</ul>
				</section>
			</div>
		</main>
	);
}