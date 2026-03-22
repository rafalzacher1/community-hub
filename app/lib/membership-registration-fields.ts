/**
 * Per–membership registration field definitions (stored as JSON on memberships.registration_fields).
 */

export type RegistrationFieldType = "text" | "email" | "textarea" | "date" | "url";

export type RegistrationFieldDef = {
  key: string;
  label: string;
  type: RegistrationFieldType;
  required?: boolean;
  placeholder?: string;
};

/** Map known keys to users table columns (camelCase matches DB). */
export const USER_COLUMN_KEYS = new Set<string>([
  "firstName",
  "lastName",
  "email",
  "studentEmail",
  "about",
  "photo",
  "country",
  "city",
  "dob",
  "spaceWord",
  "website",
  "facebook",
  "twitterX",
  "instagram",
  "linkedin",
  "comments",
]);

/** Never collect via custom schema (handled separately for accounts). */
export const RESERVED_FIELD_KEYS = new Set(["password", "membership", "membershipId"]);

const ALLOWED_TYPES: RegistrationFieldType[] = ["text", "email", "textarea", "date", "url"];

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseRegistrationFields(raw: string | null | undefined): RegistrationFieldDef[] {
  if (raw == null || String(raw).trim() === "") return [];
  try {
    const parsed = JSON.parse(String(raw)) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: RegistrationFieldDef[] = [];
    for (const item of parsed) {
      if (!isPlainObject(item)) continue;
      const key = typeof item.key === "string" ? item.key.trim() : "";
      const label = typeof item.label === "string" ? item.label.trim() : "";
      const typeRaw = typeof item.type === "string" ? item.type.trim() : "text";
      const type = (ALLOWED_TYPES.includes(typeRaw as RegistrationFieldType) ? typeRaw : "text") as RegistrationFieldType;
      if (!key || RESERVED_FIELD_KEYS.has(key)) continue;
      out.push({
        key,
        label: label || key,
        type,
        required: Boolean(item.required),
        placeholder: typeof item.placeholder === "string" ? item.placeholder : undefined,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export type ValidateDefsResult = { ok: true; fields: RegistrationFieldDef[] } | { ok: false; error: string };

const KEY_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function validateRegistrationFieldDefs(input: unknown): ValidateDefsResult {
  if (!Array.isArray(input)) return { ok: false, error: "registrationFields must be an array." };
  if (input.length > 50) return { ok: false, error: "At most 50 registration fields allowed." };
  const seen = new Set<string>();
  const fields: RegistrationFieldDef[] = [];
  for (const item of input) {
    if (!isPlainObject(item)) return { ok: false, error: "Each field must be an object." };
    const key = typeof item.key === "string" ? item.key.trim() : "";
    if (!key) return { ok: false, error: "Each field needs a non-empty key." };
    if (!KEY_RE.test(key)) return { ok: false, error: `Invalid key "${key}" (use letters, numbers, underscore).` };
    if (RESERVED_FIELD_KEYS.has(key)) return { ok: false, error: `Key "${key}" is reserved.` };
    if (seen.has(key)) return { ok: false, error: `Duplicate key "${key}".` };
    seen.add(key);
    const label = typeof item.label === "string" ? item.label.trim() : "";
    const typeRaw = typeof item.type === "string" ? item.type.trim() : "text";
    const type = (ALLOWED_TYPES.includes(typeRaw as RegistrationFieldType) ? typeRaw : "text") as RegistrationFieldType;
    fields.push({
      key,
      label: label || key,
      type,
      required: Boolean(item.required),
      placeholder: typeof item.placeholder === "string" ? item.placeholder : undefined,
    });
  }
  return { ok: true, fields };
}

function stringFromBody(body: Record<string, unknown>, key: string): string {
  const v = body[key];
  if (v == null) return "";
  return String(v).trim();
}

function basicEmailOk(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export type MapRegisterBodyResult =
  | { ok: true; columns: Record<string, string | null>; profileExtra: Record<string, string> }
  | { ok: false; error: string };

/**
 * When membership has a non-empty field schema: validate required + types; split into user columns vs profile_extra.
 * Account email/password are taken from top-level body (not required to appear in schema).
 */
export function mapDynamicRegistrationBody(
  defs: RegistrationFieldDef[],
  body: Record<string, unknown>
): MapRegisterBodyResult {
  const columns: Record<string, string | null> = {};
  const profileExtra: Record<string, string> = {};

  for (const f of defs) {
    const raw = stringFromBody(body, f.key);
    if (f.required && raw === "") {
      return { ok: false, error: `${f.label || f.key} is required.` };
    }
    if (raw === "") continue;

    if (f.type === "email" && !basicEmailOk(raw)) {
      return { ok: false, error: `${f.label || f.key} must be a valid email.` };
    }
    if (f.type === "url" && raw !== "") {
      const withProto = raw.startsWith("http://") || raw.startsWith("https://") ? raw : `https://${raw}`;
      try {
        const u = new URL(withProto);
        if (!u.hostname) return { ok: false, error: `${f.label || f.key} must be a valid URL.` };
      } catch {
        return { ok: false, error: `${f.label || f.key} must be a valid URL.` };
      }
    }

    if (USER_COLUMN_KEYS.has(f.key)) {
      columns[f.key] = raw;
    } else {
      profileExtra[f.key] = raw;
    }
  }

  return { ok: true, columns, profileExtra };
}

export function parseProfileExtra(raw: string | null | undefined): Record<string, string> {
  if (raw == null || String(raw).trim() === "") return {};
  try {
    const parsed = JSON.parse(String(raw)) as unknown;
    if (!isPlainObject(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string") out[k] = v;
      else if (v != null) out[k] = String(v);
    }
    return out;
  } catch {
    return {};
  }
}

export function stringifyProfileExtra(obj: Record<string, string>): string {
  return JSON.stringify(obj);
}
