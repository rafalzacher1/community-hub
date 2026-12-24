import { Form, Link, useActionData } from "react-router";
import type { Route } from "./+types/route";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import {
	getMemberConsents,
	getLatestMarketingConsent,
	recordMarketingConsent,
} from "../../../lib/consents.server";
export function meta() {
	return [{ title: "Email preferences" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"renew_membership_consents",
	);
	const db = context.cloudflare.env.DB;
	const marketing = await getLatestMarketingConsent(db, dbUser.id);
	const history = await getMemberConsents(db, dbUser.id).then((rows) =>
		rows.filter((r) => r.purpose === "marketing_email"),
	);
	return { marketing, history };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"renew_membership_consents",
	);
	const form = await request.formData();
	const marketing = form.get("marketing") === "on";
	await recordMarketingConsent(
		context.cloudflare.env.DB,
		dbUser.id,
		marketing,
		"email_preferences_page",
	);
	return { ok: true as const, message: "Preferences saved." };
}

export default function EmailPreferencesPage({ loaderData, actionData }: Route.ComponentProps) {
	const { marketing, history } = loaderData;
	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-2xl lg:mx-0">
				<h1 className="text-2xl font-semibold text-gray-900">Email preferences</h1>
				<p className="mt-2 text-sm text-gray-600">
					Control marketing emails. Transactional messages about your membership still
					send when needed.
				</p>
				<Form method="post" className="mt-8 space-y-4">
					<label className="flex items-center gap-2 text-sm text-gray-900">
						<input
							type="checkbox"
							name="marketing"
							defaultChecked={marketing?.granted ?? false}
							className="rounded border-gray-300"
						/>
						Send me news and updates by email
					</label>
					<button
						type="submit"
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
					>
						Save preferences
					</button>
					{actionData?.message ? (
						<p className="text-sm text-green-700">{actionData.message}</p>
					) : null}
				</Form>
				<section className="mt-10">
					<h2 className="text-sm font-semibold text-gray-900">Consent history</h2>
					<ul className="mt-3 space-y-2 text-sm text-gray-600">
						{history.length === 0 ? (
							<li>No marketing consent recorded yet.</li>
						) : (
							history.map((row, i) => (
								<li key={`${row.at}-${i}`}>
									{row.granted ? "Opted in" : "Opted out"} · {row.at}
									{row.source ? ` · ${row.source}` : ""}
								</li>
							))
						)}
					</ul>
				</section>
				<p className="mt-8 text-sm text-gray-500">
					<Link className="text-indigo-600 hover:text-indigo-500" to="/dashboard/profile">
						Back to profile
					</Link>
				</p>
			</div>
		</main>
	);
}