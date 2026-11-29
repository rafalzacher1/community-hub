import {
  D1_DATABASE_NAME,
  KV_NAMESPACE_TITLE,
  R2_BUCKET_NAME,
  WRANGLER_CONFIG_PATH,
} from "./constants.mjs";
import { readFileSync, writeFileSync } from "node:fs";

/**
 * @param {unknown} list
 * @param {string} name
 */
function findD1ByName(list, name) {
  if (!Array.isArray(list)) return null;
  return list.find((row) => row?.name === name) ?? null;
}

/**
 * @param {unknown} list
 * @param {string} title
 */
function findKvByTitle(list, title) {
  if (!Array.isArray(list)) return null;
  return list.find((row) => row?.title === title) ?? null;
}

/**
 * @param {unknown} list
 * @param {string} bucketName
 */
function findR2ByName(list, bucketName) {
  if (!Array.isArray(list)) return null;
  return list.find((row) => row?.name === bucketName || row?.bucket_name === bucketName) ?? null;
}

/**
 * Idempotent find-or-create for D1, KV, and R2 (free tier).
 * @param {ReturnType<import('./wrangler-exec.mjs').createWranglerClient>} client
 * @param {{ dryRun: boolean, log: (msg: string) => void }} ctx
 */
export async function ensureCloudflareResources(client, ctx) {
  const plan = {
    d1: { name: D1_DATABASE_NAME, id: null, action: "find" },
    kv: { title: KV_NAMESPACE_TITLE, id: null, action: "find" },
    r2: { name: R2_BUCKET_NAME, action: "find" },
  };

  const d1List = ctx.dryRun ? [] : client.d1List();
  let d1 = findD1ByName(d1List, D1_DATABASE_NAME);
  if (!d1) {
    plan.d1.action = "create";
    ctx.log(`[plan] Find or create D1 database "${D1_DATABASE_NAME}"`);
    if (!ctx.dryRun) {
      const id = client.d1Create(D1_DATABASE_NAME);
      const refreshed = client.d1List();
      d1 = findD1ByName(refreshed, D1_DATABASE_NAME) ?? (id ? { uuid: id, name: D1_DATABASE_NAME } : null);
    }
  } else {
    ctx.log(`[plan] Reuse D1 database "${D1_DATABASE_NAME}" (${d1.uuid})`);
  }
  plan.d1.id = d1?.uuid ?? null;

  const kvList = ctx.dryRun ? [] : client.kvList();
  let kv = findKvByTitle(kvList, KV_NAMESPACE_TITLE);
  if (!kv) {
    plan.kv.action = "create";
    ctx.log(`[plan] Find or create KV namespace "${KV_NAMESPACE_TITLE}"`);
    if (!ctx.dryRun) {
      const id = client.kvCreate(KV_NAMESPACE_TITLE);
      const refreshed = client.kvList();
      kv = findKvByTitle(refreshed, KV_NAMESPACE_TITLE) ?? (id ? { id, title: KV_NAMESPACE_TITLE } : null);
    }
  } else {
    ctx.log(`[plan] Reuse KV namespace "${KV_NAMESPACE_TITLE}" (${kv.id})`);
  }
  plan.kv.id = kv?.id ?? null;

  const r2List = ctx.dryRun ? [] : client.r2List();
  let r2 = findR2ByName(r2List, R2_BUCKET_NAME);
  if (!r2) {
    plan.r2.action = "create";
    ctx.log(`[plan] Find or create R2 bucket "${R2_BUCKET_NAME}"`);
    if (!ctx.dryRun) {
      client.r2Create(R2_BUCKET_NAME);
    }
  } else {
    ctx.log(`[plan] Reuse R2 bucket "${R2_BUCKET_NAME}"`);
  }

  if (!ctx.dryRun && (plan.d1.id || plan.kv.id)) {
    updateWranglerBindings({ d1Id: plan.d1.id, kvId: plan.kv.id });
    ctx.log("Updated wrangler.jsonc bindings (database_id and SESSION_KV id).");
  } else if (ctx.dryRun) {
    ctx.log(`[plan] Would update ${WRANGLER_CONFIG_PATH} with D1/KV ids and R2 bucket binding.`);
  }

  return plan;
}

/**
 * @param {{ d1Id: string | null, kvId: string | null }} ids
 */
export function updateWranglerBindings(ids) {
  let text = readFileSync(WRANGLER_CONFIG_PATH, "utf-8");
  if (ids.d1Id) {
    text = text.replace(
      /"database_id":\s*"[^"]*"/,
      `"database_id": "${ids.d1Id}"`
    );
  }
  if (ids.kvId) {
    text = text.replace(
      /"id":\s*"REPLACE_WITH_YOUR_SESSION_KV_NAMESPACE_ID"/,
      `"id": "${ids.kvId}"`
    );
    text = text.replace(
      /"preview_id":\s*"REPLACE_WITH_YOUR_PREVIEW_KV_NAMESPACE_ID"/,
      `"preview_id": "${ids.kvId}"`
    );
  }
  if (!text.includes('"r2_buckets"')) {
    text = text.replace(
      /"kv_namespaces":\s*\[[\s\S]*?\],/,
      (block) =>
        `${block}\n\t"r2_buckets": [\n\t\t{\n\t\t\t"binding": "ASSETS",\n\t\t\t"bucket_name": "${R2_BUCKET_NAME}"\n\t\t}\n\t],`
    );
  }
  writeFileSync(WRANGLER_CONFIG_PATH, text);
}