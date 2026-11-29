import { useEffect, useState, Suspense, lazy } from "react";
import type { Route } from "./+types/route";
import type { MembershipWithRegistrationFields } from "../../../lib/db.server";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { getMembershipsWithRegistrationFields } from "../../../lib/db.server";
import Loading from "../../../components/Loading";

const MembershipTypeForm = lazy(() => import("./MembershipTypeForm"));

export function meta({ location }: Route.MetaArgs) {
  const url = new URL(location.pathname + location.search, "http://localhost");
  const isCreate = url.searchParams.get("new") !== null;
  return [{ title: isCreate ? "Create membership type" : "Edit membership type" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireMembersAreaDashboard(request, context as DbSessionContext, "manage_membership_types");
  const url = new URL(request.url);
  const mode = url.searchParams.get("new") !== null ? ("create" as const) : ("edit" as const);
  const db = context.cloudflare?.env?.DB;
  const memberships = db ? await getMembershipsWithRegistrationFields(db) : [];
  return { memberships, mode };
}

export default function DashboardMembershipsRoute({ loaderData }: Route.ComponentProps) {
  const mode = loaderData?.mode ?? "edit";
  const [memberships, setMemberships] = useState<MembershipWithRegistrationFields[]>(
    Array.isArray(loaderData?.memberships) ? loaderData.memberships : []
  );
  const [loading, setLoading] = useState(false);

  const fetchMemberships = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/memberships");
      const data = (await res.json()) as MembershipWithRegistrationFields[];
      setMemberships(data);
    } catch {
      /* keep existing list */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === "edit" && memberships.length === 0 && !loaderData?.memberships?.length) {
      fetchMemberships();
    }
  }, [mode]);

  if (mode === "edit" && loading && memberships.length === 0 && !(loaderData?.memberships?.length ?? 0)) {
    return <Loading />;
  }

  const list = memberships.length > 0 ? memberships : (loaderData?.memberships ?? []);

  return (
    <main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
      <Suspense fallback={<Loading />}>
        <MembershipTypeForm
          mode={mode}
          membershipOptions={mode === "edit" ? list : []}
          onSaved={() => fetchMemberships()}
        />
      </Suspense>
    </main>
  );
}
