import { Form, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/route";
import { requireCanDashboard, type DbSessionContext } from "../../../lib/auth.server";
import {
	listRenewalReminderTemplates,
	updateRenewalReminderTemplate,
} from "../../../lib/mail/reminder-templates.server";
import { RENEWAL_REMINDER_RULES } from "../../../lib/membership/reminders.server";
import Button from "../../../components/ui/Button";

const RULE_LABELS: Record<string, string> = {
	renewal_reminder_30d_before: "30 days before expiry",
	renewal_reminder_7d_before: "7 days before expiry",
	renewal_reminder_on_expiry: "On expiry day",
	renewal_reminder_7d_after_lapse: "7 days after lapse",
};

export function meta() {
	return [{ title: "Renewal reminder templates" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "create_campaign");
	const templates = await listRenewalReminderTemplates(context.cloudflare.env.DB);
	const byKey = new Map(templates.map((t) => [t.key, t]));
	const rows = RENEWAL_REMINDER_RULES.map((rule) => {
		const t = byKey.get(rule.key);
		return {
			key: rule.key,
			label: RULE_LABELS[rule.key] ?? rule.key,
			subject: t?.subject ?? "",
			bodyMd: t?.bodyMd ?? "",
		};
	});
	return { rows };
}

export async function action({ context, request }: Route.ActionArgs) {
	await requireCanDashboard(request, context as DbSessionContext, "create_campaign");
	if (request.method !== "POST") {
		return { ok: false, error: "Method not allowed" };
	}
	const form = await request.formData();
	const key = String(form.get("key") ?? "");
	const subject = String(form.get("subject") ?? "");
	const bodyMd = String(form.get("bodyMd") ?? "");
	const result = await updateRenewalReminderTemplate(context.cloudflare.env.DB, key, {
		subject,
		bodyMd,
	});
	if (!result.ok) {
		return { ok: false, error: result.error };
	}
	return { ok: true, message: "Template saved." };
}

export default function ReminderTemplatesPage({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<typeof action>();
	const navigation = useNavigation();

	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-3xl space-y-8 lg:mx-0 lg:max-w-none">
				<div>
					<h2 className="text-base font-semibold leading-7 text-gray-900">
						Renewal reminder templates
					</h2>
					<p className="mt-1 text-sm leading-6 text-gray-500">
						Placeholders: {"{{member_name}}"}, {"{{membership_type}}"}, {"{{expiry_date}}"},{" "}
						{"{{renew_link}}"}. Content is sent as plain text (HTML is escaped).
					</p>
				</div>

				{actionData?.error && (
					<p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{actionData.error}</p>
				)}
				{actionData?.ok && actionData.message && (
					<p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
						{actionData.message}
					</p>
				)}

				<div className="space-y-10">
					{loaderData.rows.map((row) => {
						const saving =
							navigation.state !== "idle" && navigation.formData?.get("key") === row.key;
						return (
							<Form key={row.key} method="post" className="space-y-4 border-b border-gray-200 pb-8">
								<input type="hidden" name="key" value={row.key} />
								<h3 className="text-sm font-semibold text-gray-900">{row.label}</h3>
								<label className="block text-sm">
									<span className="font-medium text-gray-700">Subject</span>
									<input
										name="subject"
										defaultValue={row.subject}
										className="mt-1 block w-full rounded-md border-gray-300 shadow-sm"
										required
									/>
								</label>
								<label className="block text-sm">
									<span className="font-medium text-gray-700">Body</span>
									<textarea
										name="bodyMd"
										defaultValue={row.bodyMd}
										rows={8}
										className="mt-1 block w-full rounded-md border-gray-300 font-mono text-sm shadow-sm"
										required
									/>
								</label>
								<Button type="submit" disabled={saving}>
									{saving ? "Saving…" : "Save template"}
								</Button>
							</Form>
						);
					})}
				</div>
			</div>
		</main>
	);
}