import type { Route } from "./+types/subscribe";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { subscribe as subscribeEmail } from "../lib/services/subscribe.server";
import { jsonMessage, jsonError, jsonResponse } from "../lib/api";
import {
  allowPublicContent,
  assertCsrf,
  enforceRateLimit,
  type DbSessionContext,
} from "../lib/auth.server";

export async function loader() {
  allowPublicContent("view_public");
  return jsonResponse({ error: "Unauthorized" }, 401);
}

export async function action({ context, request }: Route.ActionArgs) {
  allowPublicContent("view_public");
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const limited = await enforceRateLimit(context as DbSessionContext, "subscribe", request, 15, 3600);
  if (limited) return limited;
  let email: string;
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { email?: string };
    email = String(body?.email ?? "").trim();
  } else {
    const formData = await request.formData();
    email = String(
      formData.get("email") ?? formData.get("email-address") ?? ""
    ).trim();
  }
  const env = context.cloudflare.env as { DB: D1Database; RESEND_API_KEY?: string };
  const result = await subscribeEmail(env.DB, email, {
    resendApiKey: env.RESEND_API_KEY,
  });
  if (!result.ok) return jsonResponse({ message: result.error }, 400);
  return jsonMessage(result.message, 201);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;