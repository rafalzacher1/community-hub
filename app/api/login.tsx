import type { Route } from "./+types/login";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { login as loginUser } from "../lib/services/auth.server";
import { sessionCookieHeader } from "../lib/session.server";
import { jsonResponse } from "../lib/api";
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
  if (request.method !== "POST") {
    return jsonResponse({ message: "Method not allowed" }, 405);
  }
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const limited = await enforceRateLimit(context as DbSessionContext, "login", request, 20, 900);
  if (limited) return limited;

  const contentType = request.headers.get("Content-Type") ?? "";
  let email: string;
  let password: string;
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { email?: string; password?: string };
    email = String(body?.email ?? "").trim();
    password = String(body?.password ?? "");
  } else {
    const formData = await request.formData();
    email = String(formData.get("email") ?? "").trim();
    password = String(formData.get("password") ?? "");
  }

  const result = await loginUser(context, email, password);

  if (!result.ok) {
    return jsonResponse({ message: result.error }, 400);
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": sessionCookieHeader(result.sessionId),
    },
  });
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;