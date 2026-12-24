/**
 * Pages business logic. Single place for get/update page by slug used by
 * page route, API, and dashboard. Uses db.server; no HTTP.
 */

import type { Page } from "../db.server";
import {
  getPageBySlug as dbGetPageBySlug,
  getPages as dbGetPages,
  createPage as dbCreatePage,
  updatePageBySlug as dbUpdatePageBySlug,
} from "../db.server";

export async function getPageBySlug(
  db: D1Database | null | undefined,
  slug: string
): Promise<Page | null> {
  if (!db || !slug) return null;
  return dbGetPageBySlug(db, slug);
}

export async function listPages(db: D1Database | null | undefined): Promise<Page[]> {
  if (!db) return [];
  try {
    return await dbGetPages(db);
  } catch (err) {
    console.error("[pages.service listPages]", err);
    return [];
  }
}

export type CreatePageInput = {
  title: string;
  slug: string;
  content?: string | null;
  status?: "draft" | "published";
};

export type CreatePageResult =
  | { ok: true; pageId: number }
  | { ok: false; error: string };

export async function createPage(
  db: D1Database,
  input: CreatePageInput
): Promise<CreatePageResult> {
  const title = input.title.trim();
  const slug = input.slug.trim();
  if (!title || !slug) {
    return { ok: false, error: "Slug, title, and content are required" };
  }

  const existing = await dbGetPageBySlug(db, slug);
  if (existing) {
    return { ok: false, error: "Page slug already exists. Choose a different one." };
  }

  const result = await dbCreatePage(db, {
    title,
    slug,
    content: input.content ?? "",
    status: input.status ?? "draft",
  });
  return { ok: true, pageId: Number(result.lastInsertRowid) };
}

export type UpdatePageInput = {
  title: string;
  slug: string;
  content?: string | null;
  status?: "draft" | "published";
};

export type UpdatePageResult = { ok: true } | { ok: false; error: string };

export async function updatePage(
  db: D1Database,
  oldSlug: string,
  input: UpdatePageInput
): Promise<UpdatePageResult> {
  if (!oldSlug) {
    return { ok: false, error: "Missing slug" };
  }

  const title = input.title.trim();
  const newSlug = input.slug.trim();
  if (!title || !newSlug) {
    return { ok: false, error: "Title and slug are required" };
  }

  const existing = await dbGetPageBySlug(db, newSlug);
  if (existing && existing.slug !== oldSlug) {
    return { ok: false, error: "Slug already exists" };
  }

  const updated = await dbUpdatePageBySlug(db, oldSlug, {
    title,
    slug: newSlug,
    content: input.content,
    status: input.status,
  });
  if (!updated) {
    return { ok: false, error: "Page not found or no changes made" };
  }
  return { ok: true };
}
