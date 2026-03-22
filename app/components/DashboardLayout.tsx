import { redirect, Outlet, type LoaderFunctionArgs } from "react-router";
import { getSession } from "../lib/session.server";
import type { SessionContext } from "../lib/session.server";

/**
 * Parent route for /dashboard/*: session check, redirect /dashboard → /dashboard/profile,
 * and outlet for child routes (profile, mail, users, etc.).
 */
export async function loader({ context, request }: LoaderFunctionArgs) {
  const user = await getSession(request, context as SessionContext);
  if (!user) {
    throw redirect("/login");
  }
  const url = new URL(request.url);
  if (url.pathname === "/dashboard" || url.pathname === "/dashboard/") {
    throw redirect("/dashboard/profile");
  }
  return { user };
}

export default function DashboardLayout() {
  return <Outlet />;
}
