import { useEffect, useRef, useState } from "react";
import { redirect, useParams } from "react-router";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import {
  CalendarDaysIcon,
  EllipsisVerticalIcon,
  UserCircleIcon,
} from "@heroicons/react/20/solid";
import type { Route } from "./+types/$slug";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { getPageBySlug } from "../../../lib/services/pages.server";
import Loading from "../../../components/Loading";
import Button from "../../../components/ui/Button";
import { TextInput } from "../../../components/ui/Input";
import Toggle from "../../../components/ui/Toggle";

function classNames(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Normalize slug: lowercase, spaces → "-" */
function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-"); // collapse multiple dashes
}

/** Convert slug to title: "-" → " ", uppercase first letter of each word */
function slugToTitle(slug: string): string {
  if (!slug.trim()) return "";
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

type PageRecord = {
  slug: string;
  title: string;
  content?: string | null;
  id?: number;
  createdAt?: string | null;
  publishedAt?: string | null;
  status?: string | null;
};

type ApiErrorBody = { error?: string };
type ApiMessageBody = { message?: string };

/** Format date for display (e.g. "17 Mar 2025, 14:30") */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type PageFormProps = {
  slug: string;
  initialPage: PageRecord | null;
  currentUser?: { fullName: string; id: string } | null;
};

export function PageForm({ slug, initialPage, currentUser = null }: PageFormProps) {
  const [enabled, setEnabled] = useState(false);
  const [page, setPage] = useState<PageRecord | null>(initialPage);
  const [error, setError] = useState<string | null>(null);
  const [pageContent, setPageContent] = useState("");
  const [newSlug, setNewSlug] = useState(initialPage?.slug ?? "");
  const [newTitle, setNewTitle] = useState(initialPage?.title ?? "");
  const [template, setTemplate] = useState(false);
  const [edit, setEdit] = useState(false);
  /** When creating, show a stable "about to be created" datetime (set once on mount) */
  const [createPreviewAt] = useState(() => new Date().toISOString());
  /** SEO / JSON-LD fields */
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [seoImageUrl, setSeoImageUrl] = useState("");
  /** Last title we set from slug; only auto-update title from slug when it still matches or title is empty */
  const lastTitleFromSlugRef = useRef<string | null>(initialPage?.title ?? null);
  const titleRef = useRef(initialPage?.title ?? "");
  titleRef.current = newTitle;
  /** Same for meta title: only auto-update from slug when empty or still matches last slug-derived value */
  const lastMetaTitleFromSlugRef = useRef<string | null>(null);
  const seoTitleRef = useRef("");
  seoTitleRef.current = seoTitle;

  useEffect(() => {
    if (initialPage) {
      setNewSlug(initialPage.slug);
      setNewTitle(initialPage.title);
      lastTitleFromSlugRef.current = initialPage.title;
      setPageContent(initialPage.content ?? "");
      setEnabled(initialPage.status === "published");
    }
  }, [initialPage]);

  useEffect(() => {
    if (!slug || slug === "new") return;
    if (initialPage) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`/api/pages/${slug}`);
        if (!response.ok) throw new Error("Page not found");
        const data = (await response.json()) as PageRecord;
        if (!cancelled) {
          setPage(data);
          setNewSlug(data.slug);
          setNewTitle(data.title);
          lastTitleFromSlugRef.current = data.title;
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, initialPage]);

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const normalized = normalizeSlug(raw);
    setNewSlug(normalized);
    const derivedTitle = slugToTitle(normalized);
    const currentTitle = titleRef.current;
    if (currentTitle === "" || currentTitle === lastTitleFromSlugRef.current) {
      lastTitleFromSlugRef.current = derivedTitle;
      setNewTitle(derivedTitle);
    }
    const currentMetaTitle = seoTitleRef.current;
    if (currentMetaTitle === "" || currentMetaTitle === lastMetaTitleFromSlugRef.current) {
      lastMetaTitleFromSlugRef.current = derivedTitle;
      setSeoTitle(derivedTitle);
    }
  };
  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewTitle(e.target.value);
  };

  const handleSavePage = async () => {
    try {
      const method = slug === "new" ? "POST" : "PUT";
      const endpoint = slug === "new" ? "/api/pages" : `/api/pages/${slug}`;
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          slug: newSlug,
          content: pageContent,
          status: enabled ? "published" : "draft",
        }),
      });
      if (!response.ok) {
        const errorData = (await response.json()) as ApiErrorBody;
        throw new Error(errorData.error || "Failed to save the page");
      }
      const result = (await response.json()) as ApiMessageBody;
      alert(result.message);
      window.location.href = `/dashboard/page/${encodeURIComponent(newSlug)}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  };

  const handleGoBack = () => window.history.back();

  if (error) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="text-red-600">Error: {error}</div>
      </main>
    );
  }

  const isNewPage = slug === "new";

  return (
    <main>
      <header className="relative isolate pt-16">
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute left-16 top-full -mt-16 transform-gpu opacity-50 blur-3xl xl:left-1/2 xl:-ml-80">
            <div
              style={{
                clipPath:
                  "polygon(100% 38.5%, 82.6% 100%, 60.2% 37.7%, 52.4% 32.1%, 47.5% 41.8%, 45.2% 65.6%, 27.5% 23.4%, 0.1% 35.3%, 17.9% 0%, 27.7% 23.4%, 76.2% 2.5%, 74.2% 56%, 100% 38.5%)",
              }}
              className="aspect-[1154/678] w-[72.125rem] bg-gradient-to-br from-[#FF80B5] to-[#9089FC]"
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-px" />
        </div>

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-none">
            <h1 className="text-2xl font-semibold leading-8 text-gray-900">
              {isNewPage ? "Creating New Page" : `Edit page${page?.id != null ? ` (ID: ${page.id})` : ""}`}
            </h1>
            <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <TextInput
                  id="page-slug"
                  value={newSlug}
                  onChange={handleSlugChange}
                  placeholder="Page slug"
                  className="max-w-md"
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-6">
                <Button variant="secondary" onClick={handleGoBack} className="hidden sm:inline-block">
                  Cancel
                </Button>
                {template ? (
                  <Button variant="secondary" onClick={() => setTemplate(false)} className="hidden sm:inline-block">
                    View Stats
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setTemplate(true)} className="hidden sm:inline-block">
                    View Template
                  </Button>
                )}
                {edit ? (
                  <Button variant="secondary" onClick={() => setEdit(false)} className="hidden sm:inline-block">
                    Save
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setEdit(true)} className="hidden sm:inline-block">
                    Edit
                  </Button>
                )}
                <Button variant="primary" onClick={handleSavePage}>
                  {isNewPage ? "Create Page" : "Update Page"}
                </Button>

                <Menu as="div" className="relative sm:hidden">
                <MenuButton className="-m-3 block p-3">
                  <span className="sr-only">More</span>
                  <EllipsisVerticalIcon aria-hidden="true" className="h-5 w-5 text-gray-500" />
                </MenuButton>
                <MenuItems
                  transition
                  className="absolute right-0 z-10 mt-0.5 w-32 origin-top-right rounded-md bg-white py-2 shadow-lg ring-1 ring-gray-900/5 transition focus:outline-none data-[closed]:scale-95 data-[closed]:transform data-[closed]:opacity-0 data-[enter]:duration-100 data-[leave]:duration-75 data-[enter]:ease-out data-[leave]:ease-in"
                >
                  <MenuItem>
                    {template ? (
                      <button
                        onClick={() => setTemplate(false)}
                        type="button"
                        className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50"
                      >
                        View Stats
                      </button>
                    ) : (
                      <button
                        onClick={() => setTemplate(true)}
                        type="button"
                        className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50"
                      >
                        View Template
                      </button>
                    )}
                  </MenuItem>
                  <MenuItem>
                    {edit ? (
                      <button
                        onClick={() => setEdit(false)}
                        type="button"
                        className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50"
                      >
                        Save
                      </button>
                    ) : (
                      <button
                        onClick={() => setEdit(true)}
                        type="button"
                        className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50"
                      >
                        Edit
                      </button>
                    )}
                  </MenuItem>
                  <MenuItem>
                    <button
                      onClick={handleGoBack}
                      type="button"
                      className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </MenuItem>
                </MenuItems>
              </Menu>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {template ? (
          <Loading />
        ) : (
          <div className="mx-auto grid max-w-2xl grid-cols-1 grid-rows-1 items-start gap-x-8 gap-y-8 lg:mx-0 lg:max-w-none lg:grid-cols-3">
            <div className="lg:col-start-3 lg:row-end-1">
              <h2 className="sr-only">Summary</h2>
              <div className="rounded-lg bg-gray-50 shadow-sm ring-1 ring-gray-900/5 p-6">
                <dl className="flex flex-wrap">
                  <div className="flex w-full flex-none items-center justify-between gap-4 sm:flex-auto">
                    <dt className="text-sm font-semibold leading-6 text-gray-900">Page Title</dt>
                    <Toggle
                      checked={enabled}
                      onChange={setEnabled}
                      label="Whether page is displayed"
                      showStateLabel
                      activeLabel="Active"
                      inactiveLabel="Inactive"
                    />
                  </div>
                  <div className="mt-3 w-full flex-auto">
                    <TextInput
                      id="title"
                      value={newTitle}
                      onChange={handleTitleChange}
                      placeholder="Page title"
                      className="mt-1"
                    />
                  </div>
                  <div className="mt-6 flex w-full flex-none gap-x-4 border-t border-gray-900/5 pt-6">
                    <dt className="flex-none">
                      <span className="sr-only">Author</span>
                      <UserCircleIcon aria-hidden="true" className="h-6 w-5 text-gray-400" />
                    </dt>
                    <dd className="text-sm font-medium leading-6 text-gray-900">
                      {isNewPage && currentUser ? currentUser.fullName : "—"}
                    </dd>
                  </div>
                  <div className="mt-4 flex w-full flex-none gap-x-4">
                    <dt className="flex-none">
                      <span className="sr-only">Date created</span>
                      <CalendarDaysIcon aria-hidden="true" className="h-6 w-5 text-gray-400" />
                    </dt>
                    <dd className="text-sm leading-6 text-gray-500">
                      {isNewPage && createPreviewAt ? (
                        <time dateTime={createPreviewAt}>{formatDateTime(createPreviewAt)}</time>
                      ) : (
                        page?.createdAt ? (
                          <time dateTime={page.createdAt}>{formatDateTime(page.createdAt)}</time>
                        ) : (
                          "—"
                        )
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="-mx-4 px-4 py-8 shadow-sm ring-1 ring-gray-900/5 sm:mx-0 sm:rounded-lg sm:px-8 sm:pb-14 lg:col-span-2 lg:row-span-2 lg:row-end-2 xl:px-16 xl:pb-20 xl:pt-16">
              <h2 className="text-base font-semibold leading-6 text-gray-900">Summary Dates</h2>
              <dl className="mt-6 grid grid-cols-1 text-sm leading-6 sm:grid-cols-2">
                <div className="sm:pr-4">
                  <dt className="inline text-gray-500">Created</dt>{" "}
                  <dd className="inline text-gray-700">
                    {isNewPage ? (
                      <time dateTime={createPreviewAt}>{formatDateTime(createPreviewAt)}</time>
                    ) : page?.createdAt ? (
                      <time dateTime={page.createdAt}>{formatDateTime(page.createdAt)}</time>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div className="mt-2 sm:mt-0 sm:pl-4">
                  <dt className="inline text-gray-500">Published</dt>{" "}
                  <dd className="inline text-gray-700">
                    {isNewPage ? (
                      enabled ? (
                        <time dateTime={createPreviewAt}>{formatDateTime(createPreviewAt)}</time>
                      ) : (
                        "Not published"
                      )
                    ) : page?.status === "published" && page?.publishedAt ? (
                      formatDateTime(page.publishedAt)
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
              </dl>
              <h2 className="text-base font-semibold leading-6 text-gray-900 mt-16">SEO</h2>
              <p className="mt-1 text-sm text-gray-500">Basic fields for structured data and meta tags.</p>
              <div className="mt-6 space-y-4">
                <TextInput
                  label="Meta title"
                  id="seo-title"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={newTitle || "Page title"}
                />
                <TextInput
                  label="Meta description"
                  id="seo-description"
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder="Short description for search and social"
                />
                <TextInput
                  label="Image URL"
                  id="seo-image"
                  value={seoImageUrl}
                  onChange={(e) => setSeoImageUrl(e.target.value)}
                  placeholder="https://… (for og:image / schema)"
                />
              </div>
            </div>

            <div className="lg:col-start-3">
              <h2 className="text-sm font-semibold leading-6 text-gray-900">Activity</h2>
              <ul role="list" className="mt-6 space-y-6">
                {isNewPage && currentUser ? (
                  <li className="relative flex gap-x-4">
                    <div className="absolute left-0 top-0 flex w-6 justify-center">
                      <div className="w-px bg-gray-200" />
                    </div>
                    <div className="relative flex h-6 w-6 flex-none items-center justify-center bg-white">
                      <div className="h-2 w-2 rounded-full bg-amber-400 ring-2 ring-amber-100" title="Pending" />
                    </div>
                    <div className="flex-auto">
                      <p className="py-0.5 text-xs leading-5 text-gray-500">
                        <span className="font-medium text-gray-900">{currentUser.fullName}</span> is about to create this page.
                      </p>
                      <time
                        dateTime={createPreviewAt}
                        className="text-xs leading-5 text-gray-400"
                      >
                        {formatDateTime(createPreviewAt)}
                      </time>
                    </div>
                  </li>
                ) : (
                  <li className="text-sm text-gray-500">No activity yet.</li>
                )}
              </ul>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function meta() {
  return [{ title: "Page" }];
}

export async function loader({ context, request, params }: Route.LoaderArgs) {
  await requireMembersAreaDashboard(request, context as DbSessionContext, "site_admin_operations");
  const slug = params.slug;
  if (!slug) throw redirect("/dashboard/page");
  const page = await getPageBySlug(context.cloudflare.env.DB, slug);
  if (!page) throw redirect("/dashboard/page");
  return { page };
}

export default function DashboardPageSlug({ loaderData }: Route.ComponentProps) {
  const params = useParams();
  const slug = params.slug ?? "";
  const page = loaderData?.page ?? null;
  return <PageForm slug={slug} initialPage={page} />;
}
