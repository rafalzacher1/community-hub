import { redirect } from "react-router";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import type { Route } from "./+types/logout";
import { clearSessionCookieHeader } from "../lib/session.server";
import { assertCsrf, clearSessionFromRequest } from "../lib/auth.server";
import { jsonError, jsonResponse } from "../lib/api";

export async function loader() {
  return jsonResponse({ error: "Unauthorized" }, 401);
}

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  await clearSessionFromRequest(request, context);
  throw redirect("/", {
    headers: {
      "Set-Cookie": clearSessionCookieHeader(),
    },
  });
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;