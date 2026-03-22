import type { Route } from "./+types/pages";
import { listPages, createPage } from "../lib/services/pages.server";
import { jsonResponse, jsonError } from "../lib/api";

export async function loader({ context }: Route.LoaderArgs) {
  const pages = await listPages(context.cloudflare.env.DB);
  return jsonResponse(pages);
}

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonError("Method not allowed", 405);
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

export default function ApiPages() {
  return null;
}
