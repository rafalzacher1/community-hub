import type { Route } from "./+types/confirm";
import { allowPublicContent, type DbSessionContext } from "../../lib/auth.server";
import { confirmNewsletterToken } from "../../lib/comms/newsletter.server";

export function meta() {
	return [{ title: "Confirm newsletter" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent("view_public");
	const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
	if (!token) throw new Response("Invalid link", { status: 400 });
	const result = await confirmNewsletterToken(
		context.cloudflare.env.DB,
		token,
		context.cloudflare.env,
	);
	if (!result.ok) throw new Response("This link is invalid or expired", { status: 400 });
	return { email: result.email };
}

export default function NewsletterConfirmPage({ loaderData }: Route.ComponentProps) {
	return (
		<main className="mx-auto max-w-lg px-6 py-16">
			<h1 className="text-xl font-semibold text-gray-900">You’re subscribed</h1>
			<p className="mt-4 text-gray-600">
				Thanks for confirming. We’ll send updates to {loaderData.email}.
			</p>
		</main>
	);
}