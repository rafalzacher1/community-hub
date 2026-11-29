import type { Route } from "./+types/mail";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import {
  listMail,
  createMail,
  updateMailStatus,
  deleteMailById,
  type CreateMailPayload,
} from "../lib/services/mail.server";
import { jsonResponse, jsonError } from "../lib/api";
import { assertCsrf, requireAdmin, type DbSessionContext } from "../lib/auth.server";

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireAdmin(request, context as DbSessionContext);
  const mail = await listMail(context.cloudflare.env.DB);
  return jsonResponse(mail);
}

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  await requireAdmin(request, context as DbSessionContext);
  type ActionBody =
    | CreateMailPayload
    | { action: "disable"; id: number }
    | { action: "enable"; id: number }
    | { action: "delete"; id: number };
  let body: ActionBody;
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const db = context.cloudflare.env.DB;
  if (body && typeof body === "object" && "action" in body && body.action === "disable") {
    const id = Number((body as { action: "disable"; id: number }).id);
    if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
    const result = await updateMailStatus(db, id, "disabled");
    if (!result.ok) return jsonError(result.error, 400);
    return jsonResponse({ message: "Mail disabled" });
  }
  if (body && typeof body === "object" && "action" in body && body.action === "enable") {
    const id = Number((body as { action: "enable"; id: number }).id);
    if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
    const result = await updateMailStatus(db, id, "active");
    if (!result.ok) return jsonError(result.error, 400);
    return jsonResponse({ message: "Mail enabled" });
  }
  if (body && typeof body === "object" && "action" in body && body.action === "delete") {
    const id = Number((body as { action: "delete"; id: number }).id);
    if (!Number.isInteger(id)) return jsonError("Invalid id", 400);
    const result = await deleteMailById(db, id);
    if (!result.ok) return jsonError(result.error, 400);
    return jsonResponse({ message: "Mail deleted" });
  }
  try {
    const result = await createMail(db, body as CreateMailPayload);
    if (!result.ok) return jsonError(result.error, 400);
    return jsonResponse({ message: "Mail saved successfully", mailId: result.mailId, slug: result.slug }, 201);
  } catch (err) {
    console.error("[api/mail action]", err);
    return jsonError(err instanceof Error ? err.message : "Failed to save mail", 500);
  }
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;