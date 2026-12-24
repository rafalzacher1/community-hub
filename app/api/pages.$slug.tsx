import type { Route } from "./+types/pages.$slug";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { getPageBySlug, updatePage } from "../lib/services/pages.server";
import { getPageAuditSnapshot } from "../lib/db.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";

export async function loader({ context, request, params }: Route.LoaderArgs) {
  await requireCanSession(request, context as DbSessionContext, "site_admin_operations");
  const slug = params.slug;
  if (!slug) return jsonError("Page not found", 404);
  const page = await getPageBySlug(context.cloudflare.env.DB, slug);
  if (!page) return jsonError("Page not found", 404);
  return jsonResponse(page);
}

export async function action({ context, request, params }: Route.ActionArgs) {
  if (request.method !== "PUT") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const { dbUser: actor } = await requireCanSession(
    request,
    context as DbSessionContext,
    "site_admin_operations",
  );
  const env = readAuditEnv(context.cloudflare.env);
  const slug = params.slug;
  if (!slug) return jsonError("Missing slug", 400);
  let body: { title?: string; slug?: string; content?: string; status?: string };
  try {
    body = (await request.json()) as {
      title?: string;
      slug?: string;
      content?: string;
      status?: string;
    };
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const statusRaw = body.status === "published" || body.status === "draft" ? body.status : undefined;
  const db = context.cloudflare.env.DB;
  const before = await getPageAuditSnapshot(db, slug);
  const result = await updatePage(db, slug, {
    title: String(body.title ?? ""),
    slug: String(body.slug ?? ""),
    content: body.content,
    status: statusRaw,
  });
  if (!result.ok) {
    const status = result.error.includes("not found") ? 404 : 400;
    return jsonError(result.error, status);
  }
  const newSlug = String(body.slug ?? slug);
  const after = await getPageAuditSnapshot(db, newSlug);
  await writeAuditFromRequest(
    db,
    request,
    {
      actorId: actor.id,
      action: AuditAction.PAGE_UPDATED,
      entityType: "page",
      entityId: before?.id != null ? Number(before.id) : null,
      before,
      after,
    },
    env
  );
  return jsonResponse({ message: "Page updated successfully" });
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;