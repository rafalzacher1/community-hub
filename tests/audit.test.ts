import { describe, it, expect, vi } from "vitest";
import * as audit from "../app/lib/audit.server";

describe("audit.server", () => {
  it("exports writeAudit only (no update/delete audit APIs)", () => {
    const keys = Object.keys(audit).filter((k) => /audit/i.test(k) && typeof (audit as Record<string, unknown>)[k] === "function");
    expect(keys).toContain("writeAudit");
    expect(keys).toContain("writeAuditFromRequest");
    expect(keys.some((k) => /delete|update/i.test(k) && k !== "writeAuditFromRequest")).toBe(false);
  });

  it("writeAudit stores before/after JSON and hashed ip, never raw ip", async () => {
    const binds: unknown[] = [];
    const db = {
      prepare: vi.fn(() => ({
        bind: (...args: unknown[]) => {
          binds.push(...args);
          return { run: vi.fn(async () => ({ meta: { changes: 1 } })) };
        },
      })),
    } as unknown as D1Database;

    await audit.writeAudit(
      db,
      {
        actorId: 7,
        action: audit.AuditAction.MEMBER_SUSPENDED,
        entityType: "member",
        entityId: 3,
        before: { accountStatus: "active" },
        after: { accountStatus: "suspended" },
        ip: "203.0.113.10",
      },
      { AUDIT_IP_HASH_SECRET: "test-secret-do-not-commit" }
    );

    expect(db.prepare).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO audit_log"));
    expect(binds[2]).toBe(audit.AuditAction.MEMBER_SUSPENDED);
    expect(binds[5]).toBe(JSON.stringify({ accountStatus: "active" }));
    expect(binds[6]).toBe(JSON.stringify({ accountStatus: "suspended" }));
    const ipHash = binds[7] as string;
    expect(ipHash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(binds)).not.toContain("203.0.113.10");
  });

  it("hashAuditIp returns null without secret or ip", async () => {
    expect(await audit.hashAuditIp("1.2.3.4", undefined)).toBeNull();
    expect(await audit.hashAuditIp(null, "secret")).toBeNull();
  });

  it("sanitizeAuditSnapshot strips password fields", () => {
    const cleaned = audit.sanitizeAuditSnapshot({
      email: "a@b.c",
      password: "hash",
      password_hash: "h2",
    }) as Record<string, unknown>;
    expect(cleaned.email).toBe("a@b.c");
    expect(cleaned.password).toBeUndefined();
    expect(cleaned.password_hash).toBeUndefined();
  });
});