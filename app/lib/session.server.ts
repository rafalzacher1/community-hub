/**
 * Session handling: session id in cookie, payload in KV.
 * KVNamespace is provided by worker-configuration.d.ts (wrangler types).
 * SESSION_KV is read from Cloudflare context here; callers pass context only.
 */

const SESSION_COOKIE = "session_id";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionUser = {
  id: string;
  email: string;
};

/** Context shape required for session (route context with cloudflare.env.SESSION_KV). */
export type SessionContext = {
  cloudflare: { env: { SESSION_KV: KVNamespace } };
};

function getKV(ctx: SessionContext): KVNamespace {
  return ctx.cloudflare.env.SESSION_KV;
}

export async function getSession(
  request: Request,
  context: SessionContext
): Promise<SessionUser | null> {
  const kv = getKV(context);
  const cookieHeader = request.headers.get("Cookie");
  const sessionId = parseCookie(cookieHeader)[SESSION_COOKIE];
  if (!sessionId) return null;
  const payload = await kv.get(`session:${sessionId}`);
  if (!payload) return null;
  try {
    return JSON.parse(payload) as SessionUser;
  } catch {
    return null;
  }
}

export function parseCookie(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const [key, ...v] = part.trim().split("=");
    const value = v.join("=").trim();
    if (key && value) out[key] = decodeURIComponent(value);
  }
  return out;
}

export async function setSession(
  context: SessionContext,
  user: SessionUser
): Promise<{ sessionId: string }> {
  const kv = getKV(context);
  const sessionId = crypto.randomUUID();
  await kv.put(`session:${sessionId}`, JSON.stringify(user), {
    expirationTtl: SESSION_TTL_SECONDS,
  });
  return { sessionId };
}

export async function deleteSession(context: SessionContext, sessionId: string): Promise<void> {
  const kv = getKV(context);
  await kv.delete(`session:${sessionId}`);
}

export function sessionCookieHeader(sessionId: string, maxAge: number = SESSION_TTL_SECONDS): string {
  return `${SESSION_COOKIE}=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${maxAge}`;
}

export function clearSessionCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;
}
