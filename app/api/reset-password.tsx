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
import {
  confirmPasswordReset,
  passwordResetGenericMessage,
  requestPasswordReset,
} from "../lib/services/password-reset.server";

export async function loader() {
  allowPublicContent("auth_account_recovery");
  return jsonResponse({ error: "Unauthorized" }, 401);
}

export async function action({ context, request }: Route.ActionArgs) {
  allowPublicContent("auth_account_recovery");
  if (request.method !== "POST") return jsonMessage("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;

  const contentType = request.headers.get("Content-Type") ?? "";
  let body: Record<string, unknown>;
  if (contentType.includes("application/json")) {
    body = (await request.json()) as Record<string, unknown>;
  } else {
    body = Object.fromEntries((await request.formData()).entries()) as Record<string, unknown>;
  }

  const actionKind = String(body.action ?? "request");
  const db = context.cloudflare.env.DB;
  const env = context.cloudflare.env;

  if (actionKind === "confirm") {
    const limited = await enforceRateLimit(
      context as DbSessionContext,
      "login",
      request,
      20,
      900,
    );
    if (limited) return limited;
    const token = String(body.token ?? "");
    const password = String(body.password ?? "");
    if (!token || !password) {
      return jsonResponse({ message: "Invalid request." }, 400);
    }
    const result = await confirmPasswordReset(db, env, token, password);
    if (!result.ok) {
      const messages: Record<string, string> = {
        invalid: "Invalid or unknown reset link.",
        expired: "This reset link has expired.",
        used: "This reset link was already used.",
        weak_password: `Password must be at least 12 characters.`,
      };
      return jsonResponse({ message: messages[result.code] ?? "Reset failed." }, 400);
    }
    return jsonMessage("Password updated. You can sign in.", 200);
  }

  const limited = await enforceRateLimit(
    context as DbSessionContext,
    "login",
    request,
    20,
    900,
  );
  if (limited) return limited;
  const email = String(body.email ?? "").trim();
  const { message } = await requestPasswordReset(db, env, request, email);
  if (message !== passwordResetGenericMessage && !email) {
    return jsonResponse({ message }, 400);
  }
  return jsonMessage(message, 200);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;