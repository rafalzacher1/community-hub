import { useEffect, useState } from "react";
import { useSearchParams, useFetcher } from "react-router";
import type { Route } from "./+types/route";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { listMail } from "../../../lib/services/mail.server";
import Loading from "../../../components/Loading";
import Button from "../../../components/ui/Button";
import Modal from "../../../components/ui/Modal";
import DataTable from "../../../components/ui/DataTable";
import MailCreateForm from "./MailCreateForm";

// ----- Mail list (was Mail.jsx) -----
const MAIL_TABS = [
  { name: "All mail", key: "all" },
  { name: "Active", key: "active" },
  { name: "Disabled", key: "disabled" },
];

type MailRow = { id: number; title?: string; slug: string; status?: string };

function MailList({ initialMail }: { initialMail?: MailRow[] }) {
  const [mail, setMail] = useState<MailRow[]>(Array.isArray(initialMail) ? initialMail : []);
  const [loading, setLoading] = useState(!Array.isArray(initialMail));
  const [error, setError] = useState("");
  const [selectedTab, setSelectedTab] = useState("all");
  const [actionPending, setActionPending] = useState<{ type: string; id: number } | null>(null);
  const [modalError, setModalError] = useState("");
  const fetcher = useFetcher();

  useEffect(() => {
    if (Array.isArray(initialMail)) {
      setLoading(false);
      return;
    }
    const fetchMail = async () => {
      try {
        const response = await fetch("/api/mail");
        if (!response.ok) throw new Error("Network response was not ok");
        const data = (await response.json()) as MailRow[];
        setMail(data);
      } catch {
        setError("Failed to fetch mail");
      } finally {
        setLoading(false);
      }
    };
    fetchMail();
  }, [initialMail]);

  const filterMailByTab = () => {
    switch (selectedTab) {
      case "all":
        return mail;
      case "active":
        return mail.filter((m) => m.status === "active");
      case "disabled":
        return mail.filter((m) => m.status === "disabled");
      default:
        return mail;
    }
  };

  const runAction = (type: string, id: number) => {
    setActionPending({ type, id });
    setModalError("");
    fetcher.submit(
      { action: type, id },
      { method: "POST", action: "/api/mail", encType: "application/json" }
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
    const { type, id } = actionPending;
    if (type === "delete") {
      setMail((prev) => prev.filter((m) => m.id !== id));
    } else if (type === "disable" || type === "enable") {
      setMail((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, status: type === "disable" ? "disabled" : "active" } : m
        )
      );
    }
    setActionPending(null);
  }, [fetcher.state, fetcher.data, actionPending]);

  if (loading) return <Loading />;
  if (error) {
    return (
      <p className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">{error}</p>
    );
  }

  const filteredMail = filterMailByTab();
  const pendingId = actionPending?.id;

  return (
    <main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
      <Modal
        open={!!modalError}
        onClose={() => setModalError("")}
        title="Error"
        message={modalError}
      />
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
            {MAIL_TABS.map((tab) => (
              <option key={tab.key} value={tab.key}>
                {tab.name}
              </option>
            ))}
          </select>
        </div>
        <div className="hidden sm:flex justify-between items-center border-b border-gray-200">
          <div className="flex-1">
            <nav aria-label="Tabs" className="-mb-px flex space-x-4">
              {MAIL_TABS.map((tab) => (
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
            href="/dashboard/mail?new"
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
            { key: "subject", header: "Subject" },
            { key: "frequency", header: "Frequency" },
            { key: "actions", header: "Actions", align: "right" },
          ]}
          data={filteredMail}
          getRowKey={(m) => (m as MailRow).slug}
          emptyMessage="There is no mail to display."
          renderRow={(page) => {
            const p = page as MailRow;
            return (
              <>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-0">
                  {p.title}
                </td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{p.slug}</td>
                <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{p.status}</td>
                <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-0">
                  <span className="inline-flex items-center gap-3">
                    <a
                      href={`/dashboard/mail/${p.slug}`}
                      className="text-indigo-600 hover:text-indigo-900 cursor-pointer"
                    >
                      Edit
                    </a>
                    {p.status === "active" ? (
                      <button
                        type="button"
                        onClick={() => runAction("disable", p.id)}
                        disabled={pendingId === p.id && fetcher.state !== "idle"}
                        className="text-amber-600 hover:text-amber-800 cursor-pointer disabled:opacity-50"
                      >
                        Disable
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => runAction("enable", p.id)}
                        disabled={pendingId === p.id && fetcher.state !== "idle"}
                        className="text-indigo-600 hover:text-indigo-800 cursor-pointer disabled:opacity-50"
                      >
                        Enable
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => runAction("delete", p.id)}
                      disabled={pendingId === p.id && fetcher.state !== "idle"}
                      className="text-red-600 hover:text-red-800 cursor-pointer disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </span>
                </td>
              </>
            );
          }}
        />
      </div>
    </main>
  );
}


// ----- Route -----
export function meta({ location }: Route.MetaArgs) {
  const url = new URL(location.pathname + location.search, "http://localhost");
  if (url.searchParams.get("new") !== null) return [{ title: "Create New Mail" }];
  return [{ title: "Mail" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireMembersAreaDashboard(request, context as DbSessionContext, "create_campaign");
  const url = new URL(request.url);
  const isNew = url.searchParams.get("new") !== null;
  const mail = await listMail(context.cloudflare?.env?.DB);
  if (isNew) {
    return { mail, mode: "new" as const };
  }
  return { mail, mode: "list" as const };
}

export default function DashboardMail({ loaderData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const isNew = searchParams.get("new") !== null;
  const slug = isNew ? "new" : null;

  useEffect(() => {
    if (typeof window === "undefined") return;
    (window as unknown as { pageData?: { slug: string } }).pageData =
      slug != null ? { slug } : undefined;
  }, [slug]);

  const mode = loaderData?.mode ?? "list";

  if (mode === "new") {
    return <MailCreateForm />;
  }

  return <MailList initialMail={loaderData?.mail ?? undefined} />;
}
