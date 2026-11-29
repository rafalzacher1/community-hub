import type { Route } from "./+types/pages";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { listPages, createPage } from "../lib/services/pages.server";
import { jsonResponse, jsonError } from "../lib/api";
import { assertCsrf, requireAdmin, type DbSessionContext } from "../lib/auth.server";

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireAdmin(request, context as DbSessionContext);
  const pages = await listPages(context.cloudflare.env.DB);
  return jsonResponse(pages);
}

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  await requireAdmin(request, context as DbSessionContext);
  let body: { title?: string; slug?: string; content?: string };
  try {
    body = (await request.json()) as { title?: string; slug?: string; content?: string };
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const result = await createPage(context.cloudflare.env.DB, {
    title: String(body.title ?? ""),
    slug: String(body.slug ?? ""),
    content: body.content ?? null,
  });
  if (!result.ok) return jsonError(result.error, 400);
  return jsonResponse({ message: "Page created successfully", pageId: result.pageId }, 201);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;