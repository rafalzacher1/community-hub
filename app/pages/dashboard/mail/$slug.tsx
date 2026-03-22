import { useEffect } from "react";
import { useParams } from "react-router";
import type { Route } from "./+types/$slug";
import { listMail } from "../../../lib/services/mail.server";
import MailCreateForm from "./MailCreateForm";

export function meta() {
  return [{ title: "Mail" }];
}

export async function loader({ context }: Route.LoaderArgs) {
  await listMail(context.cloudflare?.env?.DB);
  return {};
}

export default function DashboardMail(_props: Route.ComponentProps) {
  const params = useParams();
  const slug = params.slug ?? "";

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as unknown as { pageData?: { slug: string } }).pageData = {
        slug,
      };
    }
  }, [slug]);

  return <MailCreateForm />;
}
