import { Form, Link, useActionData, useLoaderData } from "react-router";
import type { Route } from "./+types/route";
import {
	requireGroupManageBySlug,
} from "../../../../../lib/groups/manage.server";
import type { DbSessionContext } from "../../../../../lib/auth.server";
import {
	approveJoinRequest,
	inviteToGroup,
	listGroupMembers,
	memberAuditSnapshot,
	rejectJoinRequest,
	removeGroupMember,
	setGroupMemberRole,
} from "../../../../../lib/groups/membership.server";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../../../lib/audit.server";
import type { GroupMemberRole } from "../../../../../lib/groups/types";
import { can } from "../../../../../lib/permissions";
import { buildGroupResource } from "../../../../../lib/groups/access.server";

export function meta({ params }: Route.MetaArgs) {
	return [{ title: `Manage ${params.slug}` }];
}

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const slug = params.slug ?? "";
	const { group } = await requireGroupManageBySlug(
		request,
		context as DbSessionContext,
		slug,
	);
	const members = await listGroupMembers(context.cloudflare.env.DB, group.id);
	const active = members.filter((m) => m.status === "active");
	const pending = members.filter((m) => m.status === "requested");
	const invited = members.filter((m) => m.status === "invited");
	return { group, active, pending, invited };
}

export async function action({ context, request, params }: Route.ActionArgs) {
	const slug = params.slug ?? "";
	const { group, actorId, permissionUser, memberGroupIds } =
		await requireGroupManageBySlug(
			request,
			context as DbSessionContext,
			slug,
		);
	const db = context.cloudflare.env.DB;
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	const targetId = Number(form.get("memberId"));
	const env = readAuditEnv(context.cloudflare.env);

	const writeAudit = async (
		action: (typeof AuditAction)[keyof typeof AuditAction],
		before: unknown,
		after: unknown,
	) => {
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId,
				action,
				entityType: "group_member",
				entityId: group.id,
				before,
				after,
			},
			env,
		);
	};

	if (!Number.isInteger(targetId)) {
		return { ok: false, error: "Invalid member." };
	}

	const beforeRow = await listGroupMembers(db, group.id).then((rows) =>
		rows.find((r) => r.memberId === targetId),
	);
	const beforeSnap = memberAuditSnapshot(beforeRow ?? null);

	if (intent === "approve") {
		const result = await approveJoinRequest(db, group.id, targetId);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAudit(AuditAction.GROUP_MEMBER_APPROVED, beforeSnap, memberAuditSnapshot(result.member ?? null));
		return { ok: true };
	}
	if (intent === "reject") {
		const result = await rejectJoinRequest(db, group.id, targetId);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAudit(AuditAction.GROUP_MEMBER_REJECTED, beforeSnap, null);
		return { ok: true };
	}
	if (intent === "invite") {
		const result = await inviteToGroup(db, group.id, targetId);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAudit(AuditAction.GROUP_MEMBER_INVITED, beforeSnap, memberAuditSnapshot(result.member ?? null));
		return { ok: true };
	}
	if (intent === "remove") {
		const result = await removeGroupMember(db, group.id, targetId);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAudit(AuditAction.GROUP_MEMBER_REMOVED, beforeSnap, null);
		return { ok: true };
	}
	if (intent === "setRole") {
		const role = String(form.get("role") ?? "") as GroupMemberRole;
		const accessCtx = { memberGroupIds, userTierTypeId: null };
		if (
			!can(permissionUser, "appoint_group_roles", {
				...buildGroupResource(group, accessCtx),
				appointRole: role,
			})
		) {
			return { ok: false, error: "Forbidden" };
		}
		const result = await setGroupMemberRole(db, group.id, targetId, role);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAudit(
			AuditAction.GROUP_MEMBER_ROLE_CHANGED,
			beforeSnap,
			memberAuditSnapshot(result.member ?? null),
		);
		return { ok: true };
	}

	return { ok: false, error: "Unknown action" };
}

export default function ManageGroupPage() {
	const { group, active, pending, invited } = useLoaderData<typeof loader>();
	const actionData = useActionData<typeof action>();

	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-8">
				<div>
					<h2 className="text-base font-semibold text-gray-900">
						Manage {group.name}
					</h2>
					<p className="mt-1 text-sm text-gray-500">
						<Link to={`/groups/${group.slug}`} className="text-indigo-600">
							View public group page
						</Link>
					</p>
				</div>
				{actionData?.error ? (
					<p className="text-sm text-red-600" role="alert">
						{actionData.error}
					</p>
				) : null}
				{actionData?.ok ? (
					<p className="text-sm text-green-700" role="status">
						Saved.
					</p>
				) : null}

				<section>
					<h3 className="text-sm font-semibold text-gray-900">Active members</h3>
					<ul className="mt-2 divide-y rounded-md border text-sm">
						{active.map((m) => (
							<li key={m.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
								<span className="flex-1">
									{m.displayName ?? m.email ?? `#${m.memberId}`} · {m.role}
								</span>
								<Form method="post" className="inline-flex items-center gap-1">
									<input type="hidden" name="intent" value="setRole" />
									<input type="hidden" name="memberId" value={m.memberId} />
									<select name="role" defaultValue={m.role} className="rounded border px-1 py-0.5 text-xs">
										<option value="member">member</option>
										<option value="moderator">moderator</option>
										<option value="admin">admin</option>
									</select>
									<button type="submit" className="text-indigo-600">
										Set role
									</button>
								</Form>
								<Form method="post">
									<input type="hidden" name="intent" value="remove" />
									<input type="hidden" name="memberId" value={m.memberId} />
									<button type="submit" className="text-red-600">
										Remove
									</button>
								</Form>
							</li>
						))}
					</ul>
				</section>

				<section>
					<h3 className="text-sm font-semibold text-gray-900">Join requests</h3>
					<ul className="mt-2 divide-y rounded-md border text-sm">
						{pending.length === 0 ? (
							<li className="px-3 py-2 text-gray-500">None</li>
						) : (
							pending.map((m) => (
								<li key={m.id} className="flex items-center gap-2 px-3 py-2">
									<span className="flex-1">
										{m.displayName ?? `#${m.memberId}`}
									</span>
									<Form method="post" className="inline">
										<input type="hidden" name="intent" value="approve" />
										<input type="hidden" name="memberId" value={m.memberId} />
										<button type="submit" className="text-green-700">
											Approve
										</button>
									</Form>
									<Form method="post" className="inline">
										<input type="hidden" name="intent" value="reject" />
										<input type="hidden" name="memberId" value={m.memberId} />
										<button type="submit" className="text-red-600">
											Reject
										</button>
									</Form>
								</li>
							))
						)}
					</ul>
				</section>

				<section>
					<h3 className="text-sm font-semibold text-gray-900">Invitations</h3>
					<ul className="mt-2 divide-y rounded-md border text-sm">
						{invited.map((m) => (
							<li key={m.id} className="px-3 py-2">
								{m.displayName ?? `#${m.memberId}`} (invited)
							</li>
						))}
					</ul>
					<Form method="post" className="mt-3 flex gap-2">
						<input type="hidden" name="intent" value="invite" />
						<input
							name="memberId"
							type="number"
							placeholder="Member ID"
							className="rounded-md border px-2 py-1 text-sm"
							required
						/>
						<button
							type="submit"
							className="rounded-md bg-indigo-600 px-3 py-1 text-sm text-white"
						>
							Invite
						</button>
					</Form>
				</section>
			</div>
		</main>
	);
}