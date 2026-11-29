import { useEffect, useMemo, useState } from "react";
import { useRouteLoaderData, useFetcher } from "react-router";
import type { Route } from "./+types/route";
import type { MembershipWithRegistrationFields } from "../../../lib/db.server";
import { getMembershipsWithRegistrationFields } from "../../../lib/db.server";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { listAllGroupsForAdmin } from "../../../lib/groups/groups.server";
import { listUsers } from "../../../lib/services/users.server";
import { BulkAddToGroup } from "./BulkAddToGroup";
import Loading from "../../../components/Loading";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Modal from "../../../components/ui/Modal";

type TabDef = {
  name: string;
  key: string;
  membershipValue: string | null;
};

function slugifyTabKey(name: string): string {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return s || "type";
}

function buildTabsFromMemberships(membershipList: { name: string }[]): TabDef[] {
  const all: TabDef = { name: "All Contacts", key: "all", membershipValue: null };
  if (!membershipList.length) return [all];
  const dynamic: TabDef[] = membershipList.map((m, i) => ({
    name: m.name,
    key: `type-${i}-${slugifyTabKey(m.name)}`,
    membershipValue: m.name,
  }));
  const other: TabDef = { name: "Other", key: "other", membershipValue: "__other__" };
  return [all, ...dynamic, other];
}

type UserRow = {
  _id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  membership: string | null;
  role?: string | null;
  status?: string | null;
};

export function meta() {
  return [{ title: "Users" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireMembersAreaDashboard(request, context as DbSessionContext, "manage_members_crud");
  const db = context.cloudflare?.env?.DB;
  const users = await listUsers(db);
  const memberships: MembershipWithRegistrationFields[] = db ? await getMembershipsWithRegistrationFields(db) : [];
  const groups = db
    ? (await listAllGroupsForAdmin(db))
        .filter((g) => !g.archivedAt)
        .map((g) => ({ id: g.id, name: g.name }))
    : [];
  return { users, memberships, groups };
}

export default function DashboardUsersRoute({ loaderData }: Route.ComponentProps) {
  const rootData = useRouteLoaderData("root") as { user?: { id: string; email: string } } | undefined;
  const currentUserId = rootData?.user?.id;

  const [users, setUsers] = useState<UserRow[]>(
    Array.isArray(loaderData?.users) ? (loaderData.users as UserRow[]) : []
  );
  const [membershipTypes, setMembershipTypes] = useState<MembershipWithRegistrationFields[]>(
    Array.isArray(loaderData?.memberships) ? loaderData.memberships : []
  );
  const [loading, setLoading] = useState(!Array.isArray(loaderData?.users));
  const [error, setError] = useState("");
  const [selectedTab, setSelectedTab] = useState("all");

  const tabs = useMemo(() => buildTabsFromMemberships(membershipTypes), [membershipTypes]);

  useEffect(() => {
    if (!tabs.some((t) => t.key === selectedTab)) setSelectedTab("all");
  }, [tabs, selectedTab]);
  const [actionPending, setActionPending] = useState<{ action: "suspend" | "unsuspend"; id: number } | null>(null);
  const [modalError, setModalError] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [groups] = useState(() =>
    Array.isArray(loaderData?.groups) ? loaderData.groups : [],
  );
  const fetcher = useFetcher();

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  useEffect(() => {
    if (Array.isArray(loaderData?.memberships)) {
      setMembershipTypes(loaderData.memberships as MembershipWithRegistrationFields[]);
    }
  }, [loaderData?.memberships]);

  useEffect(() => {
    if (Array.isArray(loaderData?.users)) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [usersRes, memRes] = await Promise.all([fetch("/api/users"), fetch("/api/memberships")]);
        if (!usersRes.ok) throw new Error("Network response was not ok");
        const data = (await usersRes.json()) as UserRow[];
        if (!cancelled) setUsers(data);
        if (memRes.ok) {
          const mem = (await memRes.json()) as MembershipWithRegistrationFields[];
          if (!cancelled) setMembershipTypes(Array.isArray(mem) ? mem : []);
        }
      } catch (err) {
        if (!cancelled) setError("Failed to fetch users");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loaderData?.users]);

  const runUserAction = (action: "suspend" | "unsuspend", id: number) => {
    setActionPending({ action, id });
    setModalError("");
    fetcher.submit(
      { action, id },
      { method: "POST", action: "/api/users", encType: "application/json" }
    );
  };

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || !actionPending) return;
    const data = fetcher.data as { error?: string };
    if (data.error) {
      setModalError(data.error);
      setActionPending(null);
      return;
    }
    const { action, id } = actionPending;
    setUsers((prev) =>
      prev.map((u) =>
        u._id === id
          ? { ...u, status: action === "suspend" ? "suspended" : "active" }
          : u
      )
    );
    setActionPending(null);
  }, [fetcher.state, fetcher.data, actionPending]);

  const filterUsersByTab = () => {
    if (selectedTab === "all") return users;
    const tab = tabs.find((t) => t.key === selectedTab);
    if (!tab) return users;
    if (tab.membershipValue === "__other__") {
      const known = new Set(membershipTypes.map((m) => m.name));
      return users.filter((user) => {
        const m = user.membership;
        return m == null || m === "" || !known.has(m);
      });
    }
    return users.filter((user) => user.membership === tab.membershipValue);
  };

  if (loading) {
    return <Loading />;
  }
  if (error) {
    return (
      <p className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">{error}</p>
    );
  }

  const filteredUsers = filterUsersByTab();
  const pendingId = actionPending?.id;

  return (
    <main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
      <Modal open={!!modalError} onClose={() => setModalError("")} title="Error" message={modalError} />
      <div>
        <div className="sm:hidden">
          <label htmlFor="tabs" className="sr-only">
            Select a tab
          </label>
          <select
            id="tabs"
            name="tabs"
            value={selectedTab}
            onChange={(e) => setSelectedTab(e.target.value)}
            className="block w-full rounded-md border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
          >
            {tabs.map((tab) => (
              <option key={tab.key} value={tab.key}>
                {tab.name}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex gap-2 sm:hidden">
          <a
            href="/dashboard/memberships"
            className="inline-flex flex-1 items-center justify-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
          >
            Edit
          </a>
          <a
            href="/dashboard/memberships?new"
            className="inline-flex flex-1 items-center justify-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500"
          >
            Create
          </a>
        </div>
        <div className="hidden sm:flex justify-between items-center border-b border-gray-200">
          <div className="flex-1 min-w-0">
            <nav aria-label="Tabs" className="-mb-px flex space-x-4 overflow-x-auto">
              {tabs.map((tab) => (
                <Button
                  key={tab.key}
                  type="button"
                  variant={tab.key === selectedTab ? "tabActive" : "tab"}
                  onClick={() => setSelectedTab(tab.key)}
                >
                  {tab.name}
                </Button>
              ))}
            </nav>
          </div>
          <div className="ml-4 flex shrink-0 items-center gap-2">
            <a
              href="/dashboard/memberships"
              className="inline-flex items-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              title="Manage membership types"
            >
              Edit
            </a>
            <a
              href="/dashboard/memberships?new"
              className="inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              title="Create a new membership type"
            >
              Create
            </a>
          </div>
        </div>
      </div>

      <div className="mt-2 flow-root">
        <DataTable
          columns={[
            { key: "select", header: "" },
            { key: "name", header: "Name" },
            { key: "email", header: "Email" },
            { key: "role", header: "Type" },
            { key: "actions", header: "Actions", align: "right" },
          ]}
          data={filteredUsers}
          getRowKey={(u) => String(u._id)}
          emptyMessage="There are no contacts to display."
          renderRow={(user) => (
            <>
              <td className="whitespace-nowrap py-4 pl-4 pr-3 sm:pl-0">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(user._id)}
                  onChange={() => toggleSelect(user._id)}
                  aria-label={`Select ${user.email}`}
                />
              </td>
              <td className="whitespace-nowrap py-4 pr-3 text-sm font-medium text-gray-900">
                {user.firstName} {user.lastName}
              </td>
              <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                {user.email}
              </td>
              <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                {user.membership ?? user.role ?? "—"}
              </td>
              <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-0">
                <span className="inline-flex items-center gap-3">
                  <a
                    href={
                      currentUserId && String(user._id) === currentUserId
                        ? "/dashboard/profile"
                        : `/dashboard/users/${user._id}`
                    }
                    className="text-indigo-600 hover:text-indigo-900 cursor-pointer"
                  >
                    Edit
                    <span className="sr-only">
                      , {user.firstName} {user.lastName}
                    </span>
                  </a>
                  {currentUserId && String(user._id) !== currentUserId && (
                    user.status === "suspended" ? (
                      <button
                        type="button"
                        onClick={() => runUserAction("unsuspend", user._id)}
                        disabled={pendingId === user._id && fetcher.state !== "idle"}
                        className="text-indigo-600 hover:text-indigo-800 cursor-pointer disabled:opacity-50"
                      >
                        Unsuspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => runUserAction("suspend", user._id)}
                        disabled={pendingId === user._id && fetcher.state !== "idle"}
                        className="text-amber-600 hover:text-amber-800 cursor-pointer disabled:opacity-50"
                      >
                        Suspend
                      </button>
                    )
                  )}
                </span>
              </td>
            </>
          )}
        />
        <BulkAddToGroup groups={groups} selectedIds={selectedIds} />
      </div>
    </main>
  );
}
