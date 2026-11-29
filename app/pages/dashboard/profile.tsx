import type { Route } from "./+types/profile";
import { requireMembersAreaDashboard, toSafeUser, type DbSessionContext } from "../../lib/auth.server";

export function meta() {
  return [{ title: "Profile" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { dbUser: user } = await requireMembersAreaDashboard(
    request,
    context as DbSessionContext,
    "view_own_profile",
  );
  return { user: toSafeUser(user) };
}

export default function DashboardProfile(_props: Route.ComponentProps) {
  return (
    <main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
      <div className="mx-auto max-w-2xl space-y-8 lg:mx-0 lg:max-w-none">
        <div>
          <h2 className="text-base font-semibold leading-7 text-gray-900">Profile</h2>
          <p className="mt-1 text-sm leading-6 text-gray-500">
            Use the navigation to manage mail, users, and pages.
          </p>
        </div>
      </div>
    </main>
  );
}
