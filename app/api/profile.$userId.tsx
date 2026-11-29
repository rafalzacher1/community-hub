import type { Route } from "./+types/profile.$userId";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import type { UpdateUserRow } from "../lib/db.server";
import { getMemberAuditSnapshot, updateUser } from "../lib/db.server";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { stringifyProfileExtra } from "../lib/membership-registration-fields";
import { getSafeUserById } from "../lib/services/users.server";
import { jsonResponse, jsonError } from "../lib/api";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";
import { can } from "../lib/permissions";

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const { dbUser: sessionUser, permissionUser } = await requireCanSession(
    request,
    context as DbSessionContext,
    "view_own_profile",
  );
  const userId = params.userId;
  if (!userId) return jsonError("User not found", 404);
  const id = parseInt(userId, 10);
  if (!Number.isFinite(id)) return jsonError("User not found", 404);
  const viewAction =
    sessionUser.id === id ? "view_own_profile" : "view_admin_directory";
  if (!can(permissionUser, viewAction, { ownerId: id })) {
    return jsonError("Forbidden", 403);
  }
  const user = await getSafeUserById(context.cloudflare.env.DB, id);
  if (!user) return jsonError("User not found", 404);
  return jsonResponse(user);
}

type UpdateProfileBody = {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  studentEmail?: string | null;
  country?: string | null;
  city?: string | null;
  dob?: string | null;
  website?: string | null;
  facebook?: string | null;
  twitterX?: string | null;
  instagram?: string | null;
  linkedin?: string | null;
  about?: string | null;
  profileExtra?: Record<string, string> | null;
};

export async function action({ context, request, params }: Route.ActionArgs) {
  if (request.method !== "PATCH" && request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const { dbUser: sessionUser, permissionUser } = await requireCanSession(
    request,
    context as DbSessionContext,
    "view_own_profile",
  );
  const userId = params.userId;
  if (!userId) return jsonError("User not found", 404);
  const id = parseInt(userId, 10);
  if (!Number.isFinite(id)) return jsonError("User not found", 404);
  const editAction = sessionUser.id === id ? "edit_own_profile" : "manage_members_crud";
  if (!can(permissionUser, editAction, { ownerId: id })) {
    return jsonError("Forbidden", 403);
  }
  let body: UpdateProfileBody;
  try {
    body = (await request.json()) as UpdateProfileBody;
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const db = context.cloudflare.env.DB;
  const adminEdit = sessionUser.id !== id;
  const before = adminEdit ? await getMemberAuditSnapshot(db, id) : null;
  const patch: UpdateUserRow = {
    firstName: body.firstName,
    lastName: body.lastName,
    email: body.email,
    studentEmail: body.studentEmail,
    country: body.country,
    city: body.city,
    dob: body.dob,
    website: body.website,
    facebook: body.facebook,
    twitterX: body.twitterX,
    instagram: body.instagram,
    linkedin: body.linkedin,
    about: body.about,
  };
  if (body.profileExtra !== undefined) {
    const ex = body.profileExtra;
    patch.profileExtra =
      ex && typeof ex === "object" ? stringifyProfileExtra(ex as Record<string, string>) : "{}";
  }
  await updateUser(db, id, patch);
  if (adminEdit) {
    const after = await getMemberAuditSnapshot(db, id);
    await writeAuditFromRequest(
      db,
      request,
      {
        actorId: sessionUser.id,
        action: AuditAction.MEMBER_PROFILE_UPDATED,
        entityType: "member",
        entityId: id,
        before,
        after,
      },
      readAuditEnv(context.cloudflare.env)
    );
  }
  return jsonResponse({ message: "Profile updated" });
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;