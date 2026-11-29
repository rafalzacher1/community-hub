import type { Route } from "./+types/memberships";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import {
  getMembershipsWithRegistrationFields,
  getMembershipTypeSnapshot,
  getSettingAuditSnapshot,
  getRegistrationFieldsByMembershipId,
  insertMembership,
  renameMembership,
  reassignMembershipAndDelete,
  updateMembershipRegistrationFields,
  updateMembershipTypeById,
} from "../lib/db.server";
import { validateRegistrationFieldDefs } from "../lib/membership-registration-fields";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireCanSession(request, context as DbSessionContext, "manage_membership_types");
  const db = context.cloudflare?.env?.DB;
  const list = db ? await getMembershipsWithRegistrationFields(db) : [];
  return jsonResponse(list);
}

type LifecyclePayload = {
  slug?: string;
  periodMonths?: number | null;
  renewalMode?: "rolling" | "fixed_date";
  fixedRenewalMonthDay?: string | null;
  graceDays?: number;
  requiresApproval?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
};

type ActionBody =
  | {
      action: "create";
      name: string;
      description?: string;
      permissions?: string[];
      registrationFields?: unknown;
    } & LifecyclePayload
  | ({
      action: "updateType";
      id: number;
      name: string;
      description?: string;
      permissions?: string[];
      registrationFields?: unknown;
    } & LifecyclePayload)
  | { action: "delete"; name: string; reassignTo?: string | null }
  | { action: "rename"; oldName: string; newName: string }
  | { action: "setRegistrationFields"; name: string; registrationFields: unknown };

function lifecycleFromBody(body: LifecyclePayload) {
  return {
    slug: body.slug != null ? String(body.slug).trim() : undefined,
    periodMonths:
      body.periodMonths === undefined
        ? undefined
        : body.periodMonths === null
          ? null
          : Number(body.periodMonths),
    renewalMode: (body.renewalMode === "fixed_date" ? "fixed_date" : "rolling") as
      | "rolling"
      | "fixed_date",
    fixedRenewalMonthDay:
      body.fixedRenewalMonthDay != null ? String(body.fixedRenewalMonthDay).trim() : null,
    graceDays: body.graceDays != null ? Number(body.graceDays) : 0,
    requiresApproval: Boolean(body.requiresApproval),
    isPublic: body.isPublic !== false,
    sortOrder: body.sortOrder != null ? Number(body.sortOrder) : 0,
  };
}

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const { dbUser: actor } = await requireCanSession(
    request,
    context as DbSessionContext,
    "manage_membership_types",
  );
  const env = readAuditEnv(context.cloudflare?.env);
  let body: ActionBody;
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const db = context.cloudflare?.env?.DB;
  if (!db) return jsonError("Database unavailable", 503);

  if (body.action === "create") {
    const name = String(body.name ?? "").trim();
    if (!name) return jsonError("Name is required", 400);
    const description = body.description != null ? String(body.description).trim() : "";
    const permissions =
      Array.isArray(body.permissions) && body.permissions.length > 0
        ? JSON.stringify(body.permissions)
        : null;
    let registrationFieldsJson = "[]";
    if (body.registrationFields != null) {
      const v = validateRegistrationFieldDefs(body.registrationFields);
      if (!v.ok) return jsonError(v.error, 400);
      registrationFieldsJson = JSON.stringify(v.fields);
    }
    try {
      const { lastInsertRowid } = await insertMembership(db, {
        name,
        description: description || null,
        permissions,
        registrationFieldsJson,
        ...lifecycleFromBody(body),
      });
      const typeId = Number.parseInt(lastInsertRowid, 10);
      const after = await getMembershipTypeSnapshot(db, name);
      await writeAuditFromRequest(
        db,
        request,
        {
          actorId: actor.id,
          action: AuditAction.MEMBERSHIP_TYPE_CREATED,
          entityType: "membership_type",
          entityId: Number.isFinite(typeId) ? typeId : null,
          before: null,
          after,
        },
        env
      );
      if (permissions) {
        const setting = await getSettingAuditSnapshot(db, `membership_type:${typeId}:permissions`);
        await writeAuditFromRequest(
          db,
          request,
          {
            actorId: actor.id,
            action: AuditAction.SETTING_UPSERTED,
            entityType: "setting",
            entityId: null,
            before: null,
            after: setting,
          },
          env
        );
      }
      return jsonResponse({ message: "Membership type created", name }, 201);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("UNIQUE") || msg.toLowerCase().includes("unique")) {
        return jsonError("A membership type with this name already exists", 409);
      }
      console.error("[api/memberships create]", e);
      return jsonError("Failed to create membership type", 500);
    }
  }

  if (body.action === "updateType") {
    const id = Number(body.id);
    if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
    const name = String(body.name ?? "").trim();
    if (!name) return jsonError("Name is required", 400);
    const description = body.description != null ? String(body.description).trim() : "";
    const permissions =
      Array.isArray(body.permissions) && body.permissions.length > 0
        ? JSON.stringify(body.permissions)
        : null;
    let registrationFieldsJson: string | undefined;
    if (body.registrationFields != null) {
      const v = validateRegistrationFieldDefs(body.registrationFields);
      if (!v.ok) return jsonError(v.error, 400);
      registrationFieldsJson = JSON.stringify(v.fields);
    }
    const before = await getMembershipTypeSnapshot(db, name);
    const ok = await updateMembershipTypeById(db, id, {
      name,
      description: description || null,
      permissions,
      registrationFieldsJson: registrationFieldsJson ?? undefined,
      ...lifecycleFromBody(body),
    });
    if (!ok) return jsonError("Membership type not found", 404);
    const after = await getMembershipTypeSnapshot(db, name);
    await writeAuditFromRequest(
      db,
      request,
      {
        actorId: actor.id,
        action: AuditAction.MEMBERSHIP_TYPE_UPDATED,
        entityType: "membership_type",
        entityId: id,
        before,
        after,
      },
      env
    );
    return jsonResponse({ message: "Membership type updated" });
  }

  if (body.action === "delete") {
    const name = String(body.name ?? "").trim();
    if (!name) return jsonError("Name is required", 400);
    const reassignTo = body.reassignTo != null && body.reassignTo !== "" ? String(body.reassignTo).trim() : null;
    try {
      const before = await getMembershipTypeSnapshot(db, name);
      const { usersUpdated, deleted } = await reassignMembershipAndDelete(db, name, reassignTo);
      if (!deleted) return jsonError("Membership type not found or invalid reassignment target", 400);
      const after = await getMembershipTypeSnapshot(db, name);
      await writeAuditFromRequest(
        db,
        request,
        {
          actorId: actor.id,
          action: AuditAction.MEMBERSHIP_TYPE_ARCHIVED,
          entityType: "membership_type",
          entityId: before?.id != null ? Number(before.id) : null,
          before,
          after: after ?? { archived: true, name },
        },
        env
      );
      if (usersUpdated > 0) {
        await writeAuditFromRequest(
          db,
          request,
          {
            actorId: actor.id,
            action: AuditAction.MEMBERSHIP_TYPE_REASSIGNED,
            entityType: "membership_type",
            entityId: before?.id != null ? Number(before.id) : null,
            before: { fromType: name, membersUpdated: 0 },
            after: { fromType: name, reassignTo, membersUpdated: usersUpdated },
          },
          env
        );
      }
      return jsonResponse({ message: `Reassigned ${usersUpdated} user(s).` });
    } catch (e) {
      console.error("[api/memberships delete]", e);
      return jsonError(e instanceof Error ? e.message : "Failed to delete", 500);
    }
  }

  if (body.action === "setRegistrationFields") {
    const name = String(body.name ?? "").trim();
    if (!name) return jsonError("Name is required", 400);
    const v = validateRegistrationFieldDefs(body.registrationFields);
    if (!v.ok) return jsonError(v.error, 400);
    const json = JSON.stringify(v.fields);
    try {
      const snap = await getMembershipTypeSnapshot(db, name);
      const typeId = snap?.id != null ? Number(snap.id) : null;
      const beforeFields =
        typeId != null ? await getRegistrationFieldsByMembershipId(db, typeId) : [];
      const changes = await updateMembershipRegistrationFields(db, name, json);
      if (changes === 0) return jsonError("Membership type not found", 404);
      const afterFields =
        typeId != null ? await getRegistrationFieldsByMembershipId(db, typeId) : v.fields;
      await writeAuditFromRequest(
        db,
        request,
        {
          actorId: actor.id,
          action: AuditAction.MEMBERSHIP_TYPE_FIELDS_UPDATED,
          entityType: "membership_type",
          entityId: typeId,
          before: { name, fields: beforeFields },
          after: { name, fields: afterFields },
        },
        env
      );
      return jsonResponse({ message: "Registration fields updated." });
    } catch (e) {
      console.error("[api/memberships setRegistrationFields]", e);
      return jsonError("Failed to update registration fields", 500);
    }
  }

  if (body.action === "rename") {
    const oldName = String(body.oldName ?? "").trim();
    const newName = String(body.newName ?? "").trim();
    if (!oldName || !newName) return jsonError("oldName and newName are required", 400);
    if (oldName === newName) return jsonResponse({ message: "No change." });
    try {
      const before = await getMembershipTypeSnapshot(db, oldName);
      const changes = await renameMembership(db, oldName, newName);
      if (changes === 0) return jsonError("Membership type not found", 404);
      const after = await getMembershipTypeSnapshot(db, newName);
      await writeAuditFromRequest(
        db,
        request,
        {
          actorId: actor.id,
          action: AuditAction.MEMBERSHIP_TYPE_RENAMED,
          entityType: "membership_type",
          entityId: before?.id != null ? Number(before.id) : null,
          before,
          after,
        },
        env
      );
      return jsonResponse({ message: `Renamed to "${newName}".` });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("UNIQUE") || msg.toLowerCase().includes("unique")) {
        return jsonError("A membership type with that name already exists", 409);
      }
      console.error("[api/memberships rename]", e);
      return jsonError("Failed to rename", 500);
    }
  }

  return jsonError("Invalid action", 400);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;