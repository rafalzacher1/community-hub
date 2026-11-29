import type { Route } from "./+types/group-bulk-add";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import { bulkAddMembersToGroup } from "../lib/groups/bulk.server";
import { getGroupById } from "../lib/groups/groups.server";
import { memberAuditSnapshot, getGroupMember } from "../lib/groups/membership.server";

type Body = { groupId: number; memberIds: number[] };

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"manage_members_crud",
	);
	let body: Body;
	try {
		body = (await request.json()) as Body;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	const groupId = Number(body.groupId);
	if (!Number.isInteger(groupId)) return jsonError("Invalid groupId", 400);
	const memberIds = Array.isArray(body.memberIds)
		? body.memberIds.map((id) => Number(id)).filter((id) => Number.isInteger(id))
		: [];
	if (memberIds.length === 0) return jsonError("No members selected", 400);
	if (memberIds.length > 100) return jsonError("At most 100 members per request", 400);

	const db = context.cloudflare.env.DB;
	const group = await getGroupById(db, groupId);
	if (!group || group.archivedAt) return jsonError("Group not found", 404);

	const env = readAuditEnv(context.cloudflare?.env);
	const results = await bulkAddMembersToGroup(db, groupId, memberIds);

	for (const row of results) {
		if (!row.ok) continue;
		const after = await getGroupMember(db, groupId, row.memberId);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.GROUP_MEMBER_BULK_ADDED,
				entityType: "group_member",
				entityId: groupId,
				before: null,
				after: {
					...(memberAuditSnapshot(after) as Record<string, unknown>),
					targetMemberId: row.memberId,
					bulk: true,
				},
			},
			env,
		);
	}

	return jsonResponse({ results });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;