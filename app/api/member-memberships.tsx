import type { Route } from "./+types/member-memberships";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import {
  markMembershipPaid,
  markMembershipRenewed,
  getMembershipRecordById,
} from "../lib/membership/status.server";

type ActionBody =
  | { action: "renew"; membershipId: number }
  | { action: "markPaid"; membershipId: number };

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const { dbUser: actor } = await requireCanSession(
    request,
    context as DbSessionContext,
    "change_member_type_status"
  );
  const env = readAuditEnv(context.cloudflare?.env);
  let body: ActionBody;
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const db = context.cloudflare.env.DB;
  const membershipId = Number(body.membershipId);
  if (!Number.isInteger(membershipId)) return jsonError("Invalid membershipId", 400);

  const before = await getMembershipRecordById(db, membershipId);
  if (!before) return jsonError("Membership not found", 404);

  const result =
    body.action === "markPaid"
      ? await markMembershipPaid(db, {
          membershipId,
          actorId: actor.id,
          reason: "membership.admin_mark_paid",
        })
      : await markMembershipRenewed(db, {
          membershipId,
          actorId: actor.id,
          reason: "membership.admin_mark_renewed",
        });

  if (!result.ok) return jsonError(result.error, 400);

  await writeAuditFromRequest(
    db,
    request,
    {
      actorId: actor.id,
      action: AuditAction.MEMBERSHIP_STATUS_CHANGED,
      entityType: "membership",
      entityId: membershipId,
      before: result.before,
      after: result.after,
    },
    env
  );

  return jsonResponse({
    message: body.action === "markPaid" ? "Membership marked as paid." : "Membership renewed.",
    membership: result.after,
  });
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;