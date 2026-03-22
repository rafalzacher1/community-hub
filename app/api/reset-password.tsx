import type { Route } from "./+types/reset-password";
import { jsonMessage, jsonResponse } from "../lib/api";

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return jsonMessage("Method not allowed", 405);
  const contentType = request.headers.get("Content-Type") ?? "";
  let email = "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { email?: string };
    email = String(body?.email ?? "").trim();
  } else {
    const formData = await request.formData();
    email = String(formData.get("email") ?? "").trim();
  }
  if (!email) {
    return jsonResponse({ message: "Email is required." }, 400);
  }
  // TODO: use context.cloudflare.env (DB, RESEND_API_KEY) to look up user and send reset email
  return jsonMessage(
    "If an account exists, we've sent reset instructions to that email.",
    200
  );
}

export default function ApiResetPassword() {
  return null;
}
