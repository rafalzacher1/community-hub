export const WORKER_NAME = "app";
export const D1_DATABASE_NAME = "community_hub";
export const KV_NAMESPACE_TITLE = "community-hub-session-kv";
export const R2_BUCKET_NAME = "community-hub-assets";
export const WRANGLER_CONFIG_PATH = "wrangler.jsonc";

/** Resource names are stable so re-runs find existing resources instead of duplicating. */
export const STABLE_RESOURCES = {
  d1: D1_DATABASE_NAME,
  kvTitle: KV_NAMESPACE_TITLE,
  r2: R2_BUCKET_NAME,
};