import { describe, it, expect, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { createWranglerClient } from "../scripts/setup/wrangler-exec.mjs";
import { ensureCloudflareResources } from "../scripts/setup/resources.mjs";
import { MissingScopeError } from "../scripts/setup/errors.mjs";
import { throwIfMissingScope } from "../scripts/setup/errors.mjs";
import { listMigrationFiles } from "../scripts/setup/migrations.mjs";
import { runSetup } from "../scripts/setup/index.mjs";

describe("setup migration index", () => {
  it("lists numbered sql migrations in order", () => {
    const files = listMigrationFiles();
    expect(files.length).toBeGreaterThan(0);
    expect(files[0]).toMatch(/^0001_/);
    expect(files.every((f) => /^\d+_.+\.sql$/.test(f))).toBe(true);
    expect(files.some((f) => f.startsWith("0005_"))).toBe(true);
    expect(files.some((f) => f.startsWith("0006_"))).toBe(true);
  });
});

describe("find-or-create resources (mocked wrangler)", () => {
  it("reuses existing D1/KV/R2 without create calls", async () => {
    const calls: string[] = [];
    const run = vi.fn((args: string[]) => {
      calls.push(args.join(" "));
      if (args[0] === "d1" && args[1] === "list") {
        return { status: 0, stdout: JSON.stringify([{ name: "community_hub", uuid: "d1-id" }]), stderr: "" };
      }
      if (args[0] === "kv" && args[1] === "namespace") {
        return {
          status: 0,
          stdout: JSON.stringify([{ title: "community-hub-session-kv", id: "kv-id" }]),
          stderr: "",
        };
      }
      if (args[0] === "r2" && args[1] === "bucket") {
        return { status: 0, stdout: JSON.stringify([{ name: "community-hub-assets" }]), stderr: "" };
      }
      return { status: 0, stdout: "", stderr: "" };
    });
    const client = createWranglerClient(run);
    const logs: string[] = [];
    await ensureCloudflareResources(client, {
      dryRun: false,
      log: (m) => logs.push(m),
    });
    expect(calls.some((c) => c.includes("d1 create"))).toBe(false);
    expect(calls.some((c) => c.includes("kv namespace create"))).toBe(false);
    expect(logs.some((l) => l.includes("Reuse D1"))).toBe(true);
  });

  it("creates D1 when missing (idempotent second run reuses)", async () => {
    const wranglerBefore = readFileSync("wrangler.jsonc", "utf-8");
    let hasD1 = false;
    const run = vi.fn((args: string[]) => {
      if (args[0] === "d1" && args[1] === "list") {
        return {
          status: 0,
          stdout: JSON.stringify(hasD1 ? [{ name: "community_hub", uuid: "new-d1" }] : []),
          stderr: "",
        };
      }
      if (args[0] === "d1" && args[1] === "create") {
        hasD1 = true;
        return { status: 0, stdout: 'database_id = "new-d1"\n', stderr: "" };
      }
      if (args[0] === "kv" && args[1] === "namespace") {
        return { status: 0, stdout: JSON.stringify([{ title: "community-hub-session-kv", id: "kv" }]), stderr: "" };
      }
      if (args[0] === "r2") {
        return { status: 0, stdout: JSON.stringify([{ name: "community-hub-assets" }]), stderr: "" };
      }
      return { status: 0, stdout: "", stderr: "" };
    });
    const client = createWranglerClient(run);
    try {
      await ensureCloudflareResources(client, { dryRun: false, log: () => {} });
      expect(run.mock.calls.some((c) => c[0]?.join(" ").includes("d1 create"))).toBe(true);
      run.mockClear();
      await ensureCloudflareResources(client, { dryRun: false, log: () => {} });
      expect(run.mock.calls.some((c) => c[0]?.join(" ").includes("d1 create"))).toBe(false);
    } finally {
      writeFileSync("wrangler.jsonc", wranglerBefore);
    }
  });
});

describe("missing scope errors", () => {
  it("throws MissingScopeError for D1 Edit", () => {
    expect(() => throwIfMissingScope("Error: not authorized for D1", "D1 Edit")).toThrow(MissingScopeError);
    try {
      throwIfMissingScope("Authentication error", "D1 Edit");
    } catch (e) {
      expect(e).toBeInstanceOf(MissingScopeError);
      expect((e as MissingScopeError).scope).toBe("D1 Edit");
    }
  });
});

describe("setup dry-run", () => {
  it("does not invoke wrangler mutating commands", async () => {
    const run = vi.fn(() => ({ status: 0, stdout: "", stderr: "" }));
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    await runSetup({ dryRun: true, run });
    expect(run).not.toHaveBeenCalled();
    const output = logSpy.mock.calls.map((c) => String(c[0])).join("\n");
    expect(output).toContain("DRY RUN");
    expect(output).toContain("[plan]");
    logSpy.mockRestore();
  });
});