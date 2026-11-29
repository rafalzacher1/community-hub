import { useEffect, useState } from "react";
import { Link } from "react-router";
import { requireMembersAreaDashboard, type DbSessionContext } from "../lib/auth.server";
import { listPages } from "../lib/services/pages.server";
import Loading from "./Loading";

const tabs = [
  { name: "All Pages", key: "all" },
  { name: "Active", key: "active" },
  { name: "Disabled", key: "disabled" },
];

function classNames(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export type PageRow = { slug: string; title: string; status?: string | null };

export type DashboardNavigationLoaderData = { pages?: PageRow[] };

type LoaderContext = { cloudflare?: { env?: { DB?: D1Database } } };

export function meta() {
  return [{ title: "Navigation" }];
}

export async function loader({
  context,
  request,
}: {
  context: LoaderContext;
  request: Request;
}) {
  await requireMembersAreaDashboard(request, context as DbSessionContext, "site_admin_operations");
  const pages = await listPages(context.cloudflare?.env?.DB);
  return { pages };
}

export default function DashboardNavigation({
  loaderData,
}: {
  loaderData?: DashboardNavigationLoaderData;
}) {
  const [pages, setPages] = useState<PageRow[]>(
    Array.isArray(loaderData?.pages) ? loaderData.pages : []
  );
  const [loading, setLoading] = useState(!Array.isArray(loaderData?.pages));
  const [error, setError] = useState("");
  const [selectedTab, setSelectedTab] = useState("all");

  useEffect(() => {
    if (Array.isArray(loaderData?.pages)) {
      setLoading(false);
      return;
    }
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
  }, [loaderData?.pages]);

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

  if (loading) {
    return <Loading />;
  }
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
            {tabs.map((tab) => (
              <option key={tab.key} value={tab.key}>
                {tab.name}
              </option>
            ))}
          </select>
        </div>

        <div className="hidden sm:flex justify-between items-center border-b border-gray-200">
          <div className="flex-1">
            <nav aria-label="Tabs" className="-mb-px flex space-x-4">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setSelectedTab(tab.key)}
                  className={classNames(
                    tab.key === selectedTab
                      ? "border-indigo-500 text-indigo-600"
                      : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700",
                    "whitespace-nowrap border-b-2 px-1 py-4 text-center text-sm font-medium"
                  )}
                >
                  {tab.name}
                </button>
              ))}
            </nav>
          </div>
          <Link
            to="/dashboard/page?new"
            className="ml-4 inline-flex items-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            Create
          </Link>
        </div>
      </div>

      <div className="mt-2 flow-root">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
            <table className="min-w-full divide-y divide-gray-300">
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-0"
                  >
                    Title
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900"
                  >
                    Slug
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900"
                  >
                    Status
                  </th>
                  <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-0">
                    <span className="sr-only">Edit</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredPages.map((page) => (
                  <tr key={page.slug}>
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-0">
                      {page.title}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                      {page.slug}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                      {page.status}
                    </td>
                    <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-0">
                      <Link
                        to={`/dashboard/page/${encodeURIComponent(page.slug)}`}
                        className="text-indigo-600 hover:text-indigo-900"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
