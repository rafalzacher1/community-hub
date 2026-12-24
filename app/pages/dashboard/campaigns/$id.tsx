import { Form, Link, redirect, useActionData, useLoaderData } from "react-router";
import { useEffect, useState } from "react";
import type { Route } from "./+types/$id";
import { requireMembersAreaDashboard, type DbSessionContext } from "../../../lib/auth.server";
import { AuditAction, readAuditEnv, writeAuditFromRequest } from "../../../lib/audit.server";
import { renderCampaignMarkdown } from "../../../lib/comms/campaign-sanitize.server";
import { requireCampaignComposer } from "../../../lib/comms/campaign-auth.server";
import {
	confirmCampaignSend,
	createMarketingCampaignDraft,
	getCampaignDeliveryStats,
	getMarketingCampaign,
	listCampaignDeliveryLog,
	previewCampaignRecipientCount,
	updateMarketingCampaignDraft,
} from "../../../lib/comms/campaigns.server";
import {
	enqueueCampaignDeliveries,
	sendCampaignTestToAdmin,
} from "../../../lib/comms/campaign-delivery.server";
import { listSegments } from "../../../lib/comms/segments.server";

export function meta({ data }: Route.MetaArgs) {
	const title =
		data && "campaign" in data && data.campaign ? data.campaign.subject : "Campaign";
	return [{ title }];
}

export async function loader({ context, request, params }: Route.LoaderArgs) {
	await requireMembersAreaDashboard(request, context as DbSessionContext, "create_campaign");
	const raw = params.id;
	const db = context.cloudflare.env.DB;
	const segments = await listSegments(db);

	if (raw === "new") {
		return {
			isNew: true as const,
			campaign: null,
			segments,
			stats: null,
			log: [] as Awaited<ReturnType<typeof listCampaignDeliveryLog>>,
			previewCount: null as number | null,
			previewHtml: "",
		};
	}

	const id = Number(raw);
	if (!Number.isInteger(id)) throw new Response("Not found", { status: 404 });
	const campaign = await getMarketingCampaign(db, id);
	if (!campaign) throw new Response("Not found", { status: 404 });
	await requireCampaignComposer(request, context as DbSessionContext, campaign.segmentId);
	const stats = await getCampaignDeliveryStats(db, id);
	const log = await listCampaignDeliveryLog(db, id, { limit: 100 });
	return {
		isNew: false as const,
		campaign,
		segments,
		stats,
		log,
		previewCount: null as number | null,
		previewHtml: renderCampaignMarkdown(campaign.bodyMd),
	};
}

export async function action({ context, request, params }: Route.ActionArgs) {
	const raw = params.id;
	const db = context.cloudflare.env.DB;
	const env = readAuditEnv(context.cloudflare.env);
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "");
	const subject = String(form.get("subject") ?? "").trim();
	const bodyMd = String(form.get("bodyMd") ?? "");
	const segmentId = Number(form.get("segmentId"));

	if (intent === "preview_count") {
		await requireMembersAreaDashboard(request, context as DbSessionContext, "create_campaign");
		const preview = await previewCampaignRecipientCount(db, segmentId);
		if (!preview.ok) return { error: preview.error };
		return { previewCount: preview.count.total };
	}

	if (raw === "new" && intent === "create") {
		const { dbUser } = await requireCampaignComposer(
			request,
			context as DbSessionContext,
			segmentId,
		);
		if (!subject) return { error: "Subject required" };
		const id = await createMarketingCampaignDraft(
			db,
			{ subject, bodyMd, segmentId },
			dbUser.id,
		);
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_CREATED,
				entityType: "campaign",
				entityId: id,
				after: { subject, segmentId },
			},
			env,
		);
		throw redirect(`/dashboard/campaigns/${id}`);
	}

	const id = Number(raw);
	if (!Number.isInteger(id)) return { error: "Invalid campaign" };
	const campaign = await getMarketingCampaign(db, id);
	if (!campaign) return { error: "Not found" };
	const { dbUser } = await requireCampaignComposer(
		request,
		context as DbSessionContext,
		campaign.segmentId,
	);

	if (intent === "save") {
		const result = await updateMarketingCampaignDraft(db, id, {
			subject,
			bodyMd,
			segmentId,
		});
		if (!result.ok) return { error: result.error };
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_UPDATED,
				entityType: "campaign",
				entityId: id,
				after: { subject, segmentId },
			},
			env,
		);
		return { ok: true };
	}

	if (intent === "test_send") {
		const sent = await sendCampaignTestToAdmin(
			db,
			id,
			dbUser.email,
			context.cloudflare.env,
			request,
		);
		if (!sent.ok) return { error: sent.error };
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_TEST_SENT,
				entityType: "campaign",
				entityId: id,
				after: { to: dbUser.email },
			},
			env,
		);
		return { ok: true, message: "Test email sent to you" };
	}

	if (intent === "confirm_send") {
		const confirmedRecipientCount = Number(form.get("confirmedRecipientCount"));
		const typed = String(form.get("confirmTyped") ?? "").trim();
		if (String(confirmedRecipientCount) !== typed) {
			return { error: "Confirmation number does not match" };
		}
		if (!campaign.segmentId) return { error: "Segment required" };
		const preview = await previewCampaignRecipientCount(db, campaign.segmentId);
		if (!preview.ok) return { error: preview.error };
		if (preview.count.total !== confirmedRecipientCount) {
			return {
				error: `Segment has ${preview.count.total} recipients; you confirmed ${confirmedRecipientCount}`,
			};
		}
		const scheduledAt = String(form.get("scheduledAt") ?? "").trim() || null;
		const confirmed = await confirmCampaignSend(db, {
			campaignId: id,
			confirmedRecipientCount,
			scheduledAt,
		});
		if (!confirmed.ok) return { error: confirmed.error };
		const updated = await getMarketingCampaign(db, id);
		if (updated?.status === "sending") {
			await enqueueCampaignDeliveries(db, id);
		}
		await writeAuditFromRequest(
			db,
			request,
			{
				actorId: dbUser.id,
				action: AuditAction.CAMPAIGN_SEND_CONFIRMED,
				entityType: "campaign",
				entityId: id,
				after: { confirmedRecipientCount, status: updated?.status },
			},
			env,
		);
		return { ok: true };
	}

	return null;
}

export default function DashboardCampaignComposerPage() {
	const data = useLoaderData<typeof loader>();
	const actionData = useActionData<typeof action>();
	const [bodyMd, setBodyMd] = useState(
		!data.isNew && data.campaign ? data.campaign.bodyMd : "",
	);
	const [subject, setSubject] = useState(
		!data.isNew && data.campaign ? data.campaign.subject : "",
	);
	const [segmentId, setSegmentId] = useState(
		!data.isNew && data.campaign?.segmentId
			? data.campaign.segmentId
			: (data.segments[0]?.id ?? 0),
	);
	const [confirmTyped, setConfirmTyped] = useState("");
	const [previewCount, setPreviewCount] = useState<number | null>(null);

	useEffect(() => {
		if (actionData && "previewCount" in actionData && actionData.previewCount != null) {
			setPreviewCount(actionData.previewCount);
		}
	}, [actionData]);

	const previewHtml = data.previewHtml;
	const previewStale =
		!data.isNew && data.campaign != null && bodyMd !== data.campaign.bodyMd;
	const isDraft = data.isNew || (!data.isNew && data.campaign?.status === "draft");

	return (
		<main className="px-4 py-16 sm:px-6 lg:px-0 lg:py-20">
			<div className="mx-auto max-w-5xl space-y-8 lg:mx-0">
				<Link to="/dashboard/campaigns" className="text-sm text-indigo-600 hover:text-indigo-500">
					← All campaigns
				</Link>
				<h1 className="text-2xl font-semibold text-gray-900">
					{data.isNew ? "New campaign" : data.campaign.subject}
				</h1>
				{!data.isNew && data.stats ? (
					<p className="text-sm text-gray-600">
						Queued {data.stats.queued} · Sent {data.stats.sent} · Failed {data.stats.failed} ·
						Bounced {data.stats.bounced} · Complained {data.stats.complained}
					</p>
				) : null}

				<div className="grid gap-8 lg:grid-cols-2">
					<div className="space-y-4">
						<label className="block text-sm font-medium text-gray-700">
							Subject
							<input
								name="subject"
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
								value={subject}
								disabled={!isDraft}
								onChange={(e) => setSubject(e.target.value)}
							/>
						</label>
						<label className="block text-sm font-medium text-gray-700">
							Segment
							<select
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
								value={segmentId}
								disabled={!isDraft}
								onChange={(e) => setSegmentId(Number(e.target.value))}
							>
								{data.segments.map((s) => (
									<option key={s.id} value={s.id}>
										{s.name}
									</option>
								))}
							</select>
						</label>
						<label className="block text-sm font-medium text-gray-700">
							Body (Markdown)
							<textarea
								className="mt-1 h-48 w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm"
								value={bodyMd}
								disabled={!isDraft}
								onChange={(e) => setBodyMd(e.target.value)}
							/>
						</label>
						{isDraft ? (
							<div className="flex flex-wrap gap-2">
								<Form method="post">
									<input type="hidden" name="intent" value={data.isNew ? "create" : "save"} />
									<input type="hidden" name="subject" value={subject} />
									<input type="hidden" name="bodyMd" value={bodyMd} />
									<input type="hidden" name="segmentId" value={segmentId} />
									<button
										type="submit"
										className="rounded-md bg-gray-900 px-3 py-2 text-sm font-semibold text-white"
									>
										{data.isNew ? "Create draft" : "Save draft"}
									</button>
								</Form>
								<Form method="post">
									<input type="hidden" name="intent" value="preview_count" />
									<input type="hidden" name="segmentId" value={segmentId} />
									<button
										type="submit"
										className="rounded-md border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700"
										onClick={() => undefined}
									>
										Preview recipient count
									</button>
								</Form>
								{!data.isNew ? (
									<Form method="post">
										<input type="hidden" name="intent" value="test_send" />
										<button
											type="submit"
											className="rounded-md border border-indigo-300 px-3 py-2 text-sm font-semibold text-indigo-700"
										>
											Send test to me
										</button>
									</Form>
								) : null}
							</div>
						) : null}
						{previewCount != null ? (
							<p className="text-sm text-gray-600">
								Segment matches <strong>{previewCount}</strong> recipients.
							</p>
						) : null}
					</div>
					<div>
						<h2 className="text-sm font-semibold text-gray-900">Preview (sanitised)</h2>
						{previewStale ? (
							<p className="mt-2 text-xs text-gray-500">Save draft to refresh preview.</p>
						) : null}
						<div
							className="prose mt-2 max-w-none rounded-lg border border-gray-200 p-4 text-sm"
							dangerouslySetInnerHTML={{ __html: previewHtml }}
						/>
					</div>
				</div>

				{isDraft && !data.isNew && previewCount != null ? (
					<Form method="post" className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
						<input type="hidden" name="intent" value="confirm_send" />
						<input type="hidden" name="confirmedRecipientCount" value={previewCount} />
						<p className="text-sm text-amber-900">
							To queue delivery to exactly <strong>{previewCount}</strong> recipients, type{" "}
							<strong>{previewCount}</strong> below and confirm.
						</p>
						<input
							name="confirmTyped"
							className="w-40 rounded border border-amber-300 px-2 py-1 text-sm"
							value={confirmTyped}
							onChange={(e) => setConfirmTyped(e.target.value)}
							placeholder={String(previewCount)}
						/>
						<button
							type="submit"
							className="block rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
						>
							Confirm and queue send
						</button>
					</Form>
				) : null}

				{!data.isNew && data.log.length > 0 ? (
					<section className="space-y-2">
						<h2 className="text-lg font-semibold text-gray-900">Delivery log</h2>
						<table className="min-w-full text-sm">
							<thead>
								<tr className="border-b text-left text-gray-500">
									<th className="py-2 pr-4">Email</th>
									<th className="py-2 pr-4">Status</th>
									<th className="py-2">Sent at</th>
								</tr>
							</thead>
							<tbody>
								{data.log.map((row) => (
									<tr key={row.id} className="border-b border-gray-100">
										<td className="py-2 pr-4">{row.email ?? "—"}</td>
										<td className="py-2 pr-4">{row.status}</td>
										<td className="py-2">{row.sentAt ?? "—"}</td>
									</tr>
								))}
							</tbody>
						</table>
					</section>
				) : null}
			</div>
		</main>
	);
}