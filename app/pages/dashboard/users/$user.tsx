import { useEffect, Suspense, lazy } from "react";
import { useParams } from "react-router";
import type { Route } from "./+types/$user";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { getSafeUserById } from "../../../lib/services/users.server";
import Loading from "../../../components/Loading";

const Profile = lazy(() => import("../profile/Profile"));

export function meta() {
  return [{ title: "User Profile" }];
}

export async function loader({ context, request, params }: Route.LoaderArgs) {
  await requireMembersAreaDashboard(request, context as DbSessionContext, "manage_members_crud");
  const userParam = params.user;
  if (!userParam) return { user: null };
  const id = parseInt(userParam, 10);
  if (!Number.isFinite(id)) return { user: null };
  const user = await getSafeUserById(context.cloudflare.env.DB, id);
  return { user };
}

export default function DashboardUserProfile({ loaderData }: Route.ComponentProps) {
  const params = useParams();
  const userParam = params.user ?? "";

  useEffect(() => {
    if (typeof window !== "undefined" && userParam) {
      (window as unknown as { pageData?: { user_id: string } }).pageData = {
        user_id: userParam,
      };
    }
  }, [userParam]);

  if (!loaderData?.user) {
    return (
      <p className="px-4 py-16 text-gray-600">User not found.</p>
    );
  }

  return (
    <Suspense fallback={<Loading />}>
      <Profile />
    </Suspense>
  );
}
