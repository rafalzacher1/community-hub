import type { Route } from "./+types/$slug";
import { allowPublicContent } from "../../lib/auth.server";
import { getPublishedCmsPageBySlug } from "../../lib/cms/public-pages.server";

export function meta({ data }: Route.MetaArgs) {
	return [{ title: data?.page?.title ?? "Page" }];
}

export async function loader({ context, params }: Route.LoaderArgs) {
	allowPublicContent("view_public");
	const slug = params.slug;
	if (!slug) throw new Response("Not found", { status: 404 });
	const page = await getPublishedCmsPageBySlug(context.cloudflare.env.DB, slug);
	if (!page) throw new Response("Not found", { status: 404 });
	return { page };
}

export default function PublicCmsPage({ loaderData }: Route.ComponentProps) {
	const { page } = loaderData;
	return (
		<main className="mx-auto max-w-3xl px-4 py-16">
			<h1 className="text-3xl font-semibold text-gray-900">{page.title}</h1>
			<div
				className="prose mt-8 max-w-none"
				dangerouslySetInnerHTML={{ __html: page.bodyHtml }}
			/>
		</main>
	);
}