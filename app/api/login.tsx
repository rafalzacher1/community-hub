import type { Route } from "./+types/login";
import { login as loginUser } from "../lib/services/auth.server";
import { sessionCookieHeader } from "../lib/session.server";
import { jsonResponse } from "../lib/api";

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return jsonResponse({ message: "Method not allowed" }, 405);
  }

  const contentType = request.headers.get("Content-Type") ?? "";
  let email: string;
  let password: string;
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { email?: string; password?: string };
    email = String(body?.email ?? "").trim();
    password = String(body?.password ?? "");
  } else {
    const formData = await request.formData();
    email = String(formData.get("email") ?? "").trim();
    password = String(formData.get("password") ?? "");
  }

  const result = await loginUser(context, email, password);

  if (!result.ok) {
    return jsonResponse({ message: result.error }, 400);
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": sessionCookieHeader(result.sessionId),
    },
  });
}

export default function ApiLogin() {
  return null;
}
