import type { Route } from "./+types/pages.$slug";
import { getPageBySlug, updatePage } from "../lib/services/pages.server";
import { jsonResponse, jsonError } from "../lib/api";

export async function loader({ context, params }: Route.LoaderArgs) {
  const slug = params.slug;
  if (!slug) return jsonError("Page not found", 404);
  const page = await getPageBySlug(context.cloudflare.env.DB, slug);
  if (!page) return jsonError("Page not found", 404);
  return jsonResponse(page);
}

export async function action({ context, request, params }: Route.ActionArgs) {
  if (request.method !== "PUT") return jsonError("Method not allowed", 405);
  const slug = params.slug;
  if (!slug) return jsonError("Missing slug", 400);
  let body: { title?: string; slug?: string };
  try {
    body = (await request.json()) as { title?: string; slug?: string };
  } catch {
    return jsonError("Invalid JSON", 400);
  }
  const result = await updatePage(context.cloudflare.env.DB, slug, {
    title: String(body.title ?? ""),
    slug: String(body.slug ?? ""),
  });
  if (!result.ok) {
    const status = result.error.includes("not found") ? 404 : 400;
    return jsonError(result.error, status);
  }
  return jsonResponse({ message: "Page updated successfully" });
}

export default function ApiPagesSlug() {
  return null;
}
