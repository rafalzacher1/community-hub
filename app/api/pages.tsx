import type { Route } from "./+types/pages";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { listPages, createPage } from "../lib/services/pages.server";
import { getPageAuditSnapshot } from "../lib/db.server";
import { jsonResponse, jsonError } from "../lib/api";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../lib/audit.server";
import { assertCsrf, requireCanSession, type DbSessionContext } from "../lib/auth.server";

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireCanSession(request, context as DbSessionContext, "site_admin_operations");
  const pages = await listPages(context.cloudflare.env.DB);
  return jsonResponse(pages);
}

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
  const csrf = assertCsrf(request);
  if (csrf) return csrf;
  const { dbUser: actor } = await requireCanSession(
    request,
    context as DbSessionContext,
    "site_admin_operations",
  );
  const env = readAuditEnv(context.cloudflare.env);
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
  const status =
    body.status === "published" || body.status === "draft" ? body.status : "draft";
  const result = await createPage(context.cloudflare.env.DB, {
    title: String(body.title ?? ""),
    slug: String(body.slug ?? ""),
    content: body.content ?? null,
    status,
  });
  if (!result.ok) return jsonError(result.error, 400);
  const slug = String(body.slug ?? "").trim();
  const after = slug ? await getPageAuditSnapshot(context.cloudflare.env.DB, slug) : null;
  await writeAuditFromRequest(
    context.cloudflare.env.DB,
    request,
    {
      actorId: actor.id,
      action: AuditAction.PAGE_CREATED,
      entityType: "page",
      entityId: after?.id != null ? Number(after.id) : null,
      before: null,
      after,
    },
    env
  );
  return jsonResponse({ message: "Page created successfully", pageId: result.pageId }, 201);
}

export const headers = apiRouteHeaders;

export default ApiResourceRoute;