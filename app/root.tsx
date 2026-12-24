import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import { useLocation } from "react-router";
import type { Route } from "./+types/root";
import { getSession, type SessionContext } from "./lib/session.server";
import { getSafeUserById } from "./lib/services/users.server";
import { loadPublicNavigation } from "./lib/cms/public-pages.server";
import PageLayout from "./components/Layout";
import Error404 from "./components/Error404";
import "./app.css";

export async function loader({ context, request }: Route.LoaderArgs) {
  const session = await getSession(request, context as SessionContext);
  const db = context.cloudflare.env.DB;
  const publicNav = await loadPublicNavigation(db);
  if (!session) return { user: null, publicNav };
  const dbUser = await getSafeUserById(db, Number(session.id));
  if (!dbUser || dbUser.status === "suspended") {
    return { user: null, publicNav };
  }
  return {
    publicNav,
    user: {
      id: String(dbUser.id),
      email: dbUser.email,
      membership: dbUser.membership,
      firstName: dbUser.firstName,
      lastName: dbUser.lastName,
    },
  };
}

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const location = useLocation();
  const pathname = location.pathname;
  const bare = pathname === "/reset-password";
  const isDashboardNoSidebar =
    (pathname === "/dashboard/page" && (location.search?.includes("new") ?? false)) ||
    (pathname.startsWith("/dashboard/page/") && pathname !== "/dashboard/page") ||
    (pathname === "/dashboard/mail" && (location.search?.includes("new") ?? false)) ||
    (pathname.startsWith("/dashboard/mail/") && pathname !== "/dashboard/mail") ||
    (pathname === "/dashboard/users" && (location.search?.includes("new") ?? false)) ||
    pathname === "/dashboard/memberships";
  const nav =
    pathname.startsWith("/dashboard") && !isDashboardNoSidebar ? pathname : undefined;
  return (
    <PageLayout nav={nav} bare={bare}>
      <Outlet />
    </PageLayout>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <PageLayout>
        <Error404 />
      </PageLayout>
    );
  }

  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = "Error";
    details = error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <PageLayout>
      <main className="pt-16 p-4 container mx-auto">
        <h1>{message}</h1>
        <p>{details}</p>
        {stack && (
          <pre className="w-full p-4 overflow-x-auto">
            <code>{stack}</code>
          </pre>
        )}
      </main>
    </PageLayout>
  );
}
