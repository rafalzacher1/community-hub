import type { Route } from "./+types/register";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonMessage, jsonResponse } from "../lib/api";
import {
  allowPublicContent,
  assertCsrf,
  enforceRateLimit,
  type DbSessionContext,
} from "../lib/auth.server";
import { resolvePublicMembershipTypeId } from "../lib/membership/signup.server";
import { signupWithMembershipType } from "../lib/services/signup-flow.server";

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
    body = Object.fromEntries((await request.formData()).entries()) as Record<string, unknown>;
  }

  const db = context.cloudflare.env.DB;
  const membershipTypeId =
    Number(body.membershipTypeId) ||
    (await resolvePublicMembershipTypeId(db, String(body.membership ?? ""))) ||
    0;
  if (!membershipTypeId) {
    return jsonResponse({ message: "Choose a membership type." }, 400);
  }

  const result = await signupWithMembershipType(db, context.cloudflare.env, request, {
    email: String(body.email ?? ""),
    password: String(body.password ?? ""),
    firstName: String(body.firstName ?? ""),
    lastName: String(body.lastName ?? ""),
    membershipTypeId,
    body,
  });

  if (!result.ok) {
    return jsonResponse({ message: result.error }, 400);
  }
  return jsonMessage(
    "Check your email for a verification link to complete signup.",
    201,
  );
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;