import type { Route } from "./+types/reset-password";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonMessage, jsonResponse } from "../lib/api";
import {
  allowPublicContent,
  assertCsrf,
  enforceRateLimit,
  type DbSessionContext,
} from "../lib/auth.server";

export async function loader() {
  allowPublicContent("auth_account_recovery");
  return jsonResponse({ error: "Unauthorized" }, 401);
}

export async function action({ context, request }: Route.ActionArgs) {
  allowPublicContent("auth_account_recovery");
  if (request.method !== "POST") return jsonMessage("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const limited = await enforceRateLimit(context as DbSessionContext, "reset-password", request, 10, 3600);
  if (limited) return limited;
  const contentType = request.headers.get("Content-Type") ?? "";
  let email = "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { email?: string };
    email = String(body?.email ?? "").trim();
  } else {
    const formData = await request.formData();
    email = String(formData.get("email") ?? "").trim();
  }
  if (!email) {
    return jsonResponse({ message: "Email is required." }, 400);
  }
  return jsonMessage(
    "If an account exists, we've sent reset instructions to that email.",
    200
  );
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;