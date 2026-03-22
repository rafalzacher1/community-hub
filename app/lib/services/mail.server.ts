/**
 * Mail business logic: list mail with shaped rows. Used by API and dashboard.
 * Uses db.server; no HTTP.
 */

import {
  getMail as dbGetMail,
  getMailById as dbGetMailById,
  insertMail as dbInsertMail,
  updateMailStatus as dbUpdateMailStatus,
  deleteMail as dbDeleteMail,
  type InsertMailRow,
} from "../db.server";

export type CreateMailPayload = {
  title?: string;
  slug?: string;
  subject?: string;
  bodyType?: "plain" | "html";
  bodyPlain?: string;
  bodyHtml?: string;
  recipientTypes?: string[];
  scheduleMode?: "now" | "once" | "recurring";
  scheduledAt?: string;
  interval?: string;
  recurringTime?: string;
  status?: string;
};

export type CreateMailResult = { ok: true; mailId: number; slug: string } | { ok: false; error: string };

export async function createMail(
  db: D1Database | null | undefined,
  payload: CreateMailPayload
): Promise<CreateMailResult> {
  if (!db) return { ok: false, error: "Database not available" };
  const title = (payload.title ?? "").trim();
  const slugBase = title ? title.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") : "";
  const finalSlug = (payload.slug && String(payload.slug).trim()) || slugBase || String(Date.now());
  const row: InsertMailRow = {
    slug: finalSlug,
    title: title || "Untitled",
    status: payload.status ?? "active",
    subject: payload.subject ?? "",
    bodyType: payload.bodyType ?? "plain",
    bodyPlain: payload.bodyPlain ?? "",
    bodyHtml: payload.bodyHtml ?? "",
    recipientTypes: JSON.stringify(payload.recipientTypes ?? []),
    scheduleMode: payload.scheduleMode ?? "now",
    scheduledAt: payload.scheduledAt ?? null,
    scheduleInterval: payload.interval ?? "daily",
    recurringTime: payload.recurringTime ?? "09:00",
  };
  try {
    const result = await dbInsertMail(db, row);
    const mailId = parseInt(result.lastInsertRowid, 10) || 0;
    return { ok: true, mailId, slug: finalSlug };
  } catch (err) {
    console.error("[mail.service createMail]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Failed to save mail" };
  }
}

export type MailItem = {
  id: number;
  title: string;
  slug: string;
  status: string;
  /** @deprecated Legacy JSON blob; always null with normalized mail table. */
  data: string | null;
  createdAt: string | null;
};

export async function listMail(db: D1Database | null | undefined): Promise<MailItem[]> {
  if (!db) return [];
  try {
    const rows = await dbGetMail(db);
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      status: row.status,
      data: null,
      createdAt: row.createdAt,
    }));
  } catch (err) {
    console.error("[mail.service listMail]", err);
    return [];
  }
}

export type UpdateStatusResult = { ok: true } | { ok: false; error: string };
export type DeleteMailResult = { ok: true } | { ok: false; error: string };

export async function updateMailStatus(
  db: D1Database | null | undefined,
  id: number,
  status: "active" | "disabled"
): Promise<UpdateStatusResult> {
  if (!db) return { ok: false, error: "Database not available" };
  try {
    const row = await dbGetMailById(db, id);
    if (!row) return { ok: false, error: "Mail not found" };
    await dbUpdateMailStatus(db, id, status);
    return { ok: true };
  } catch (err) {
    console.error("[mail.service updateMailStatus]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Failed to update status" };
  }
}

export async function deleteMailById(
  db: D1Database | null | undefined,
  id: number
): Promise<DeleteMailResult> {
  if (!db) return { ok: false, error: "Database not available" };
  try {
    await dbDeleteMail(db, id);
    return { ok: true };
  } catch (err) {
    console.error("[mail.service deleteMailById]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Failed to delete mail" };
  }
}
