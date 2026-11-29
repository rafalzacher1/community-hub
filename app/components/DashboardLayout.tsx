import { redirect, Outlet, type LoaderFunctionArgs } from "react-router";
import { requireMembersAreaDashboard, toSafeUser, type DbSessionContext } from "../lib/auth.server";

/**
 * Parent route for /dashboard/*: session check, redirect /dashboard → /dashboard/profile,
 * and outlet for child routes (profile, mail, users, etc.).
 */
export async function loader({ context, request }: LoaderFunctionArgs) {
  const { dbUser: user } = await requireMembersAreaDashboard(
    request,
    context as DbSessionContext,
    "view_own_profile",
  );
  const url = new URL(request.url);
  if (url.pathname === "/dashboard" || url.pathname === "/dashboard/") {
    throw redirect("/dashboard/profile");
  }
  return { user: toSafeUser(user) };
}

export default function DashboardLayout() {
  return <Outlet />;
}