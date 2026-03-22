import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import {
  deleteSession,
  parseCookie,
  clearSessionCookieHeader,
} from "../lib/session.server";

const SESSION_COOKIE = "session_id";

export async function action({ context, request }: Route.ActionArgs) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const cookieHeader = request.headers.get("Cookie");
  const sessionId = parseCookie(cookieHeader ?? null)[SESSION_COOKIE];
  if (sessionId) {
    await deleteSession(context, sessionId);
  }
  throw redirect("/", {
    headers: {
      "Set-Cookie": clearSessionCookieHeader(),
    },
  });
}

export default function ApiLogout() {
  return null;
}
