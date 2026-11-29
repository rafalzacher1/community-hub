import type { Route } from "./+types/groups";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import {
	archiveGroup,
	createGroup,
	groupAuditSnapshot,
	listAllGroupsForAdmin,
	updateGroup,
} from "../lib/groups/groups.server";
import type { GroupUpsertInput } from "../lib/groups/types";
import { GROUP_KINDS, GROUP_JOIN_POLICIES, GROUP_VISIBILITIES } from "../lib/groups/types";

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanSession(request, context as DbSessionContext, "create_archive_groups");
	const groups = await listAllGroupsForAdmin(context.cloudflare.env.DB);
	return jsonResponse(groups);
}

type ActionBody =
	| ({ action: "create" } & GroupUpsertInput)
	| ({ action: "update"; id: number } & GroupUpsertInput)
	| { action: "archive"; id: number };

function parseInput(body: Record<string, unknown>): GroupUpsertInput | null {
	const name = String(body.name ?? "");
	const kind = String(body.kind ?? "group");
	const visibility = String(body.visibility ?? "members");
	const joinPolicy = String(body.joinPolicy ?? body.join_policy ?? "open");
	if (
		!GROUP_KINDS.includes(kind as (typeof GROUP_KINDS)[number]) ||
		!GROUP_VISIBILITIES.includes(visibility as (typeof GROUP_VISIBILITIES)[number]) ||
		!GROUP_JOIN_POLICIES.includes(joinPolicy as (typeof GROUP_JOIN_POLICIES)[number])
	) {
		return null;
	}
	const typeIds = Array.isArray(body.membershipTypeIds)
		? body.membershipTypeIds.map((v) => Number(v)).filter((n) => Number.isInteger(n))
		: [];
	return {
		name,
		slug: body.slug != null ? String(body.slug) : undefined,
		kind: kind as GroupUpsertInput["kind"],
		description: body.description != null ? String(body.description) : null,
		visibility: visibility as GroupUpsertInput["visibility"],
		joinPolicy: joinPolicy as GroupUpsertInput["joinPolicy"],
		parentGroupId:
			body.parentGroupId != null && body.parentGroupId !== ""
				? Number(body.parentGroupId)
				: null,
		forumEnabled: body.forumEnabled !== false,
		membershipTypeIds: typeIds,
	};
}

export async function action({ context, request }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const { dbUser: actor } = await requireCanSession(
		request,
		context as DbSessionContext,
		"create_archive_groups",
	);
	const env = readAuditEnv(context.cloudflare?.env);
	let body: ActionBody;
	try {
		body = (await request.json()) as ActionBody;
	} catch {
		return jsonError("Invalid JSON", 400);
	}
	const db = context.cloudflare.env.DB;

	if (body.action === "create") {
		const input = parseInput(body as Record<string, unknown>);
		if (!input) return jsonError("Invalid group payload", 400);
		const result = await createGroup(db, input);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_CREATED,
				entityType: "group",
				entityId: result.group.id,
				before: null,
				after: groupAuditSnapshot(result.group),
			},
			env,
		);
		return jsonResponse(result.group);
	}

	if (body.action === "update") {
		const id = Number(body.id);
		if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
		const beforeGroup = await listAllGroupsForAdmin(db).then((g) => g.find((x) => x.id === id));
		const input = parseInput(body as Record<string, unknown>);
		if (!input) return jsonError("Invalid group payload", 400);
		const result = await updateGroup(db, id, input);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_UPDATED,
				entityType: "group",
				entityId: id,
				before: beforeGroup ? groupAuditSnapshot(beforeGroup) : null,
				after: groupAuditSnapshot(result.group),
			},
			env,
		);
		return jsonResponse(result.group);
	}

	if (body.action === "archive") {
		const id = Number(body.id);
		if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
		const beforeGroup = await listAllGroupsForAdmin(db).then((g) => g.find((x) => x.id === id));
		const result = await archiveGroup(db, id);
		if (!result.ok) return jsonError(result.error, 400);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: actor.id,
				action: AuditAction.GROUP_ARCHIVED,
				entityType: "group",
				entityId: id,
				before: beforeGroup ? groupAuditSnapshot(beforeGroup) : null,
				after: groupAuditSnapshot(result.group),
			},
			env,
		);
		return jsonResponse(result.group);
	}

	return jsonError("Unknown action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;