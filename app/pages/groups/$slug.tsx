import { Form, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/$slug";
import {
	allowPublicContent,
	loadOptionalCanSession,
	requireMembersAreaDashboard,
	type DbSessionContext,
} from "../../lib/auth.server";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../lib/audit.server";
import {
	buildGroupResource,
	canViewGroupPage,
	loadGroupAccessContext,
} from "../../lib/groups/access.server";
import { getGroupBySlug } from "../../lib/groups/groups.server";
import {
	acceptGroupInvite,
	approveJoinRequest,
	assertManageGroup,
	inviteToGroup,
	joinOpenGroup,
	leaveGroup,
	getGroupMember,
	listGroupMembers,
	memberAuditSnapshot,
	rejectJoinRequest,
	requestToJoinGroup,
	setGroupMemberRole,
} from "../../lib/groups/membership.server";
import { can } from "../../lib/permissions";
import Button from "../../components/ui/Button";

export async function loader({ context, request, params }: Route.LoaderArgs) {
	allowPublicContent();
	const db = context.cloudflare.env.DB;
	const group = await getGroupBySlug(db, params.slug);
	if (!group) throw new Response("Not found", { status: 404 });

	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const memberId = session?.dbUser.id ?? null;
	const accessCtx = await loadGroupAccessContext(db, memberId);
	const permUser = session?.permissionUser ?? null;

	if (!canViewGroupPage(permUser, group, accessCtx)) {
		throw new Response("Not found", { status: 404 });
	}

	const membership = memberId ? await getGroupMember(db, group.id, memberId) : null;
	const canManage =
		permUser &&
		can(permUser, "manage_group_membership", buildGroupResource(group, accessCtx));
	const members = canManage ? await listGroupMembers(db, group.id) : [];

	return { group, membership, members, canManage: Boolean(canManage), isLoggedIn: Boolean(memberId) };
}

export async function action({ context, request, params }: Route.ActionArgs) {
	const { dbUser: actor, permissionUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"join_leave_open_group",
	);
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare?.env);
	const group = await getGroupBySlug(db, params.slug);
	if (!group || group.archivedAt) {
		return { ok: false, error: "Not found" };
	}
	const accessCtx = await loadGroupAccessContext(db, actor.id);
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	const targetMemberId = Number(form.get("memberId"));

	const resource = buildGroupResource(group, accessCtx);

	if (intent === "join") {
		const result = await joinOpenGroup(db, group.id, actor.id);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_JOINED,
			entityType: "group_member",
			entityId: group.id,
			after: memberAuditSnapshot(result.member ?? null),
		}, env);
		return { ok: true };
	}
	if (intent === "request") {
		const result = await requestToJoinGroup(db, group.id, actor.id);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_REQUESTED,
			entityType: "group_member",
			entityId: group.id,
			after: memberAuditSnapshot(result.member ?? null),
		}, env);
		return { ok: true };
	}
	if (intent === "acceptInvite") {
		const result = await acceptGroupInvite(db, group.id, actor.id);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_INVITE_ACCEPTED,
			entityType: "group_member",
			entityId: group.id,
			after: memberAuditSnapshot(result.member ?? null),
		}, env);
		return { ok: true };
	}
	if (intent === "leave") {
		const result = await leaveGroup(db, group.id, actor.id);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_LEFT,
			entityType: "group_member",
			entityId: group.id,
		}, env);
		return { ok: true };
	}

	if (!assertManageGroup(permissionUser, group, accessCtx.memberGroupIds)) {
		return { ok: false, error: "Forbidden" };
	}
	if (!Number.isInteger(targetMemberId)) {
		return { ok: false, error: "Invalid member" };
	}

	if (intent === "approve") {
		const result = await approveJoinRequest(db, group.id, targetMemberId);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_APPROVED,
			entityType: "group_member",
			entityId: group.id,
			after: memberAuditSnapshot(result.member ?? null),
		}, env);
		return { ok: true };
	}
	if (intent === "reject") {
		const result = await rejectJoinRequest(db, group.id, targetMemberId);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_REJECTED,
			entityType: "group_member",
			entityId: group.id,
		}, env);
		return { ok: true };
	}
	if (intent === "invite") {
		const result = await inviteToGroup(db, group.id, targetMemberId);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_INVITED,
			entityType: "group_member",
			entityId: group.id,
			after: memberAuditSnapshot(result.member ?? null),
		}, env);
		return { ok: true };
	}
	if (intent === "setRole") {
		const role = String(form.get("role") ?? "") as "member" | "moderator" | "admin";
		if (
			!can(permissionUser, "appoint_group_roles", {
				...resource,
				appointRole: role,
			})
		) {
			return { ok: false, error: "Forbidden" };
		}
		const result = await setGroupMemberRole(db, group.id, targetMemberId, role);
		if (!result.ok) return { ok: false, error: result.error };
		await writeAuditFromRequest(db, request, {
			actorId: actor.id,
			action: AuditAction.GROUP_MEMBER_ROLE_CHANGED,
			entityType: "group_member",
			entityId: group.id,
			after: memberAuditSnapshot(result.member ?? null),
		}, env);
		return { ok: true };
	}

	return { ok: false, error: "Unknown action" };
}

export default function GroupPage({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<typeof action>();
	const navigation = useNavigation();
	const { group, membership, members, canManage, isLoggedIn } = loaderData;
	const pending = navigation.state !== "idle";

	return (
		<main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
			<h1 className="text-2xl font-semibold text-gray-900">{group.name}</h1>
			<p className="mt-1 text-sm capitalize text-gray-500">
				{group.kind} · {group.visibility} · {group.joinPolicy.replace("_", "-")}
			</p>
			{group.description ? (
				<p className="mt-6 text-gray-800 whitespace-pre-wrap">{group.description}</p>
			) : null}

			{actionData?.error && (
				<p className="mt-4 text-sm text-red-600">{actionData.error}</p>
			)}
			{actionData?.ok && (
				<p className="mt-4 text-sm text-green-700">Updated.</p>
			)}

			{isLoggedIn && (
				<div className="mt-8 flex flex-wrap gap-3">
					{membership?.status === "active" ? (
						<Form method="post">
							<input type="hidden" name="intent" value="leave" />
							<Button type="submit" variant="secondary" disabled={pending}>
								Leave group
							</Button>
						</Form>
					) : membership?.status === "invited" ? (
						<Form method="post">
							<input type="hidden" name="intent" value="acceptInvite" />
							<Button type="submit" disabled={pending}>
								Accept invitation
							</Button>
						</Form>
					) : membership?.status === "requested" ? (
						<p className="text-sm text-gray-600">Join request pending approval.</p>
					) : group.joinPolicy === "invite" ? (
						<p className="text-sm text-gray-600">This group is invite-only.</p>
					) : (
						<Form method="post">
							<input
								type="hidden"
								name="intent"
								value={group.joinPolicy === "request" ? "request" : "join"}
							/>
							<Button type="submit" disabled={pending}>
								{group.joinPolicy === "request" ? "Request to join" : "Join group"}
							</Button>
						</Form>
					)}
				</div>
			)}

			{!isLoggedIn && group.joinPolicy === "open" && (
				<p className="mt-8 text-sm text-gray-600">
					<a href="/login" className="text-indigo-600">
						Sign in
					</a>{" "}
					to join this group.
				</p>
			)}

			{canManage && members.length > 0 && (
				<div className="mt-12">
					<h2 className="text-sm font-semibold text-gray-900">Members</h2>
					<ul className="mt-3 divide-y divide-gray-100 border rounded-md">
						{members.map((m) => (
							<li
								key={m.id}
								className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
							>
								<span>
									{m.displayName ?? m.email ?? `#${m.memberId}`} — {m.status} ({m.role})
								</span>
								{m.status === "requested" && (
									<span className="flex gap-2">
										<Form method="post" className="inline">
											<input type="hidden" name="intent" value="approve" />
											<input type="hidden" name="memberId" value={m.memberId} />
											<button type="submit" className="text-indigo-600">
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
									</span>
								)}
							</li>
						))}
					</ul>
				</div>
			)}

		</main>
	);
}