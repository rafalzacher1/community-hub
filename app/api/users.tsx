import type { Route } from "./+types/users";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { listUsers } from "../lib/services/users.server";
import { setUserStatus } from "../lib/db.server";
import { jsonResponse, jsonError } from "../lib/api";
import { assertCsrf, requireAdmin, type DbSessionContext } from "../lib/auth.server";

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireAdmin(request, context as DbSessionContext);
  const users = await listUsers(context.cloudflare.env.DB);
  return jsonResponse(users);
}

type ActionBody = { action: "suspend" | "unsuspend"; id: number };

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  await requireAdmin(request, context as DbSessionContext);
  let body: ActionBody;
  try {
    body = (await request.json()) as ActionBody;
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const { action, id } = body;
  if (action !== "suspend" && action !== "unsuspend") return jsonError("Invalid action", 400);
  const userId = Number(id);
  if (!Number.isInteger(userId)) return jsonError("Invalid id", 400);
  const db = context.cloudflare.env.DB;
  await setUserStatus(db, userId, action === "suspend" ? "suspended" : "active");
  return jsonResponse({ message: action === "suspend" ? "User suspended" : "User unsuspended" });
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;