import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import type { Route } from "./+types/route";
import { listPages } from "../../../lib/services/pages.server";
import { getSession } from "../../../lib/session.server";
import { getUserById } from "../../../lib/services/users.server";
import { PageForm } from "./$slug";
import Loading from "../../../components/Loading";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";

const TABS = [
  { name: "All Pages", key: "all" },
  { name: "Active", key: "active" },
  { name: "Disabled", key: "disabled" },
];

type PageRow = { slug: string; title: string; status?: string | null };

export function meta({ location }: Route.MetaArgs) {
  const url = new URL(location.pathname + location.search, "http://localhost");
  if (url.searchParams.get("new") !== null) return [{ title: "Create New Page" }];
  return [{ title: "Pages" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const isNew = url.searchParams.get("new") !== null;
  if (isNew) {
    let currentUser: { fullName: string; id: string } | null = null;
    const session = await getSession(request, context);
    if (session) {
      const dbUser = await getUserById(context.cloudflare?.env?.DB, Number(session.id));
      if (dbUser) {
        const fullName = [dbUser.firstName, dbUser.lastName].filter(Boolean).join(" ").trim() || dbUser.email;
        currentUser = { fullName, id: String(dbUser.id) };
      }
    }
    return { pages: null, mode: "new" as const, currentUser };
  }
  const pages = await listPages(context.cloudflare?.env?.DB);
  return { pages, mode: "list" as const, currentUser: null };
}

export default function DashboardPageRoute({ loaderData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const mode = loaderData?.mode ?? "list";

  const [pages, setPages] = useState<PageRow[]>(
    Array.isArray(loaderData?.pages) ? (loaderData.pages as PageRow[]) : []
  );
  const [loading, setLoading] = useState(!Array.isArray(loaderData?.pages));
  const [error, setError] = useState("");
  const [selectedTab, setSelectedTab] = useState("all");

  useEffect(() => {
    if (Array.isArray(loaderData?.pages)) {
      setLoading(false);
      return;
    }
    if (mode !== "list") return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/pages");
        if (!response.ok) throw new Error("Network response was not ok");
        const data = (await response.json()) as PageRow[];
        if (!cancelled) setPages(data);
      } catch (err) {
        if (!cancelled) setError("Failed to fetch pages");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loaderData?.pages, mode]);

  const filterPagesByTab = () => {
    switch (selectedTab) {
      case "all":
        return pages;
      case "active":
        return pages.filter((p) => p.status === "active");
      case "disabled":
        return pages.filter((p) => p.status === "disabled");
      default:
        return pages;
    }
  };

  if (mode === "new") {
    return <PageForm slug="new" initialPage={null} currentUser={loaderData?.currentUser ?? null} />;
  }

  if (loading) return <Loading />;
  if (error) {
    return (
      <p className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">{error}</p>
    );
  }

  const filteredPages = filterPagesByTab();

  return (
    <main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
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
            {TABS.map((tab) => (
              <option key={tab.key} value={tab.key}>
                {tab.name}
              </option>
            ))}
          </select>
        </div>
        <div className="hidden sm:flex justify-between items-center border-b border-gray-200">
          <div className="flex-1">
            <nav aria-label="Tabs" className="-mb-px flex space-x-4">
              {TABS.map((tab) => (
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
          <a
            href="/dashboard/page?new"
            className="ml-4 inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            Create
          </a>
        </div>
      </div>
      <div className="mt-2 flow-root">
        <DataTable
          columns={[
            { key: "title", header: "Title" },
            { key: "slug", header: "Slug" },
            { key: "status", header: "Status" },
            { key: "actions", header: "Actions", align: "right" },
          ]}
          data={filteredPages}
          getRowKey={(p) => (p as PageRow).slug}
          emptyMessage="There are no pages to display."
          renderRow={(page) => {
            const p = page as PageRow;
            return (
              <>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-0">
                  {p.title}
                </td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{p.slug}</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{p.status}</td>
                <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-0">
                  <a
                    href={`/dashboard/page/${encodeURIComponent(p.slug)}`}
                    className="text-indigo-600 hover:text-indigo-900"
                  >
                    Edit
                  </a>
                </td>
              </>
            );
          }}
        />
      </div>
    </main>
  );
}
