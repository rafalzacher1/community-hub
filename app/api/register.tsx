import type { Route } from "./+types/register";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { registerFromBody } from "../lib/services/auth.server";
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
  const limited = await enforceRateLimit(context as DbSessionContext, "register", request, 10, 3600);
  if (limited) return limited;

  const contentType = request.headers.get("Content-Type") ?? "";
  let body: Record<string, unknown>;
  if (contentType.includes("application/json")) {
    body = (await request.json()) as Record<string, unknown>;
  } else {
    body = Object.fromEntries(
      (await request.formData()).entries()
    ) as Record<string, unknown>;
  }

  const result = await registerFromBody(context.cloudflare.env.DB, body);

  if (!result.ok) {
    return jsonResponse({ message: result.error }, 400);
  }
  return jsonMessage("User registered successfully", 201);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;