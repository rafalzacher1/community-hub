import type { Route } from "./+types/users";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { listUsers } from "../lib/services/users.server";
import {
  getMemberAuditSnapshot,
  setMemberSiteRole,
  setUserStatus,
  softDeleteMember,
} from "../lib/db.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireCanSession(request, context as DbSessionContext, "manage_members_crud");
  const users = await listUsers(context.cloudflare.env.DB);
  return jsonResponse(users);
}

type ActionBody =
  | { action: "suspend" | "unsuspend"; id: number }
  | { action: "delete"; id: number }
  | { action: "setSiteRole"; id: number; siteRole: "member" | "site_admin" };

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const { dbUser: actor } = await requireCanSession(
    request,
    context as DbSessionContext,
    "manage_members_crud",
  );
  let body: ActionBody;
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const db = context.cloudflare.env.DB;
  const env = readAuditEnv(context.cloudflare.env);
  const userId = Number(body.id);
  if (!Number.isInteger(userId)) return jsonError("Invalid id", 400);

  if (body.action === "suspend" || body.action === "unsuspend") {
    const before = await getMemberAuditSnapshot(db, userId);
    await setUserStatus(db, userId, body.action === "suspend" ? "suspended" : "active");
    const after = await getMemberAuditSnapshot(db, userId);
    await writeAuditFromRequest(
      db,
      request,
      {
        actorId: actor.id,
        action:
          body.action === "suspend" ? AuditAction.MEMBER_SUSPENDED : AuditAction.MEMBER_UNSUSPENDED,
        entityType: "member",
        entityId: userId,
        before,
        after,
      },
      env
    );
    return jsonResponse({
      message: body.action === "suspend" ? "User suspended" : "User unsuspended",
    });
  }

  if (body.action === "delete") {
    const before = await getMemberAuditSnapshot(db, userId);
    const ok = await softDeleteMember(db, userId);
    if (!ok) return jsonError("Member not found", 404);
    const after = await getMemberAuditSnapshot(db, userId);
    await writeAuditFromRequest(
      db,
      request,
      {
        actorId: actor.id,
        action: AuditAction.MEMBER_DELETED,
        entityType: "member",
        entityId: userId,
        before,
        after,
      },
      env
    );
    return jsonResponse({ message: "Member deleted" });
  }

  if (body.action === "setSiteRole") {
    if (body.siteRole !== "member" && body.siteRole !== "site_admin") {
      return jsonError("Invalid siteRole", 400);
    }
    const before = await getMemberAuditSnapshot(db, userId);
    const roleResult = await setMemberSiteRole(db, userId, body.siteRole);
    if (roleResult === "last_admin") {
      return jsonError("Cannot remove the last site admin", 409);
    }
    if (roleResult !== "ok") return jsonError("Member not found", 404);
    const after = await getMemberAuditSnapshot(db, userId);
    await writeAuditFromRequest(
      db,
      request,
      {
        actorId: actor.id,
        action: AuditAction.MEMBER_ROLE_CHANGED,
        entityType: "member",
        entityId: userId,
        before,
        after,
      },
      env
    );
    return jsonResponse({ message: "Site role updated" });
  }

  return jsonError("Invalid action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;