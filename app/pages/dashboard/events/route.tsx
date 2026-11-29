import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/route";
import { requireCanSession, type DbSessionContext } from "../../../lib/auth.server";
import { canCreateOrgEvent } from "../../../lib/events/access.server";
import type { EventRow, EventVisibility } from "../../../lib/events/types";
import { EVENT_VISIBILITIES } from "../../../lib/events/types";
import Button from "../../../components/ui/Button";

export function meta() {
	return [{ title: "Manage events" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const canOrg = canCreateOrgEvent(permissionUser);
	const isGroupAdmin = Object.values(permissionUser.group_roles).some(
		(r) => r === "admin",
	);
	if (!canOrg && !isGroupAdmin) {
		throw new Response("Forbidden", { status: 403 });
	}
	return { canOrg };
}

export default function DashboardEventsPage({ loaderData }: Route.ComponentProps) {
	type EventListRow = EventRow & {
		registrationCounts?: { going: number; waitlisted: number };
	};
	const [events, setEvents] = useState<EventListRow[]>([]);
	const [error, setError] = useState("");
	const [form, setForm] = useState({
		id: 0,
		title: "",
		slug: "",
		description: "",
		startsAtLocal: "",
		endsAtLocal: "",
		timezone: "Europe/London",
		location: "",
		onlineUrl: "",
		capacity: "",
		visibility: "public" as EventVisibility,
		groupId: "",
		tierTypeIds: "",
		registrationOpensAtLocal: "",
		registrationClosesAtLocal: "",
		waitlistEnabled: false,
		allowGuests: false,
		reminderHoursBefore: "24",
	});

	const refresh = async () => {
		const res = await fetch("/api/events");
		if (!res.ok) {
			setError("Failed to load events");
			return;
		}
		setEvents((await res.json()) as EventListRow[]);
	};

	useEffect(() => {
		void refresh();
	}, []);

	const post = async (payload: Record<string, unknown>) => {
		setError("");
		const res = await fetch("/api/events", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
		});
		const data = (await res.json()) as { error?: string };
		if (!res.ok) {
			setError(data.error ?? "Request failed");
			return;
		}
		setForm({
			id: 0,
			title: "",
			slug: "",
			description: "",
			startsAtLocal: "",
			endsAtLocal: "",
			timezone: "Europe/London",
			location: "",
			onlineUrl: "",
			capacity: "",
			visibility: "public",
			groupId: "",
			tierTypeIds: "",
			registrationOpensAtLocal: "",
			registrationClosesAtLocal: "",
			waitlistEnabled: false,
			allowGuests: false,
			reminderHoursBefore: "24",
		});
		await refresh();
	};

	const save = async () => {
		const tierTypeIds = form.tierTypeIds
			.split(",")
			.map((s) => Number.parseInt(s.trim(), 10))
			.filter((n) => Number.isInteger(n));
		const base = {
			title: form.title,
			slug: form.slug || undefined,
			description: form.description,
			startsAtLocal: form.startsAtLocal,
			endsAtLocal: form.endsAtLocal || null,
			timezone: form.timezone,
			location: form.location || null,
			onlineUrl: form.onlineUrl || null,
			capacity: form.capacity ? Number(form.capacity) : null,
			visibility: form.visibility,
			groupId: form.groupId ? Number(form.groupId) : null,
			tierTypeIds,
			registrationOpensAtLocal: form.registrationOpensAtLocal || null,
			registrationClosesAtLocal: form.registrationClosesAtLocal || null,
			waitlistEnabled: form.waitlistEnabled,
			allowGuests: form.allowGuests,
			reminderHoursBefore: Number(form.reminderHoursBefore) || 24,
		};
		if (form.id) {
			await post({ action: "update", id: form.id, ...base });
		} else {
			await post({ action: "create", ...base, status: "draft" });
		}
	};

	const edit = (e: EventRow) => {
		setForm({
			id: e.id,
			title: e.title,
			slug: e.slug,
			description: e.description ?? "",
			startsAtLocal: "",
			endsAtLocal: "",
			timezone: e.timezone,
			location: e.location ?? "",
			onlineUrl: e.onlineUrl ?? "",
			capacity: e.capacity != null ? String(e.capacity) : "",
			visibility: e.visibility,
			groupId: e.groupId != null ? String(e.groupId) : "",
			tierTypeIds: e.tierTypeIds.join(","),
			registrationOpensAtLocal: "",
			registrationClosesAtLocal: "",
			waitlistEnabled: e.waitlistEnabled,
			allowGuests: e.allowGuests,
			reminderHoursBefore: String(e.reminderHoursBefore),
		});
	};

	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-4xl space-y-8">
				<h2 className="text-base font-semibold text-gray-900">Events</h2>
				{loaderData.canOrg && (
					<p className="text-sm text-gray-600">Org-wide events omit group id.</p>
				)}
				{error && <p className="text-sm text-red-600">{error}</p>}
				<div className="grid gap-3 sm:grid-cols-2">
					<input
						className="rounded-md border-gray-300"
						placeholder="Title"
						value={form.title}
						onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
					/>
					<input
						className="rounded-md border-gray-300"
						placeholder="Slug"
						value={form.slug}
						onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
					/>
					<input
						className="rounded-md border-gray-300"
						placeholder="Starts (YYYY-MM-DDTHH:mm)"
						value={form.startsAtLocal}
						onChange={(e) => setForm((f) => ({ ...f, startsAtLocal: e.target.value }))}
					/>
					<input
						className="rounded-md border-gray-300"
						placeholder="Timezone (IANA)"
						value={form.timezone}
						onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
					/>
					<select
						className="rounded-md border-gray-300"
						value={form.visibility}
						onChange={(e) =>
							setForm((f) => ({
								...f,
								visibility: e.target.value as typeof form.visibility,
							}))
						}
					>
						{EVENT_VISIBILITIES.map((v) => (
							<option key={v} value={v}>
								{v}
							</option>
						))}
					</select>
					<input
						className="rounded-md border-gray-300"
						placeholder="Group id (group events)"
						value={form.groupId}
						onChange={(e) => setForm((f) => ({ ...f, groupId: e.target.value }))}
					/>
					<input
						className="col-span-full rounded-md border-gray-300"
						placeholder="Tier type ids (comma, for tiers visibility)"
						value={form.tierTypeIds}
						onChange={(e) => setForm((f) => ({ ...f, tierTypeIds: e.target.value }))}
					/>
					<textarea
						className="col-span-full rounded-md border-gray-300"
						placeholder="Description"
						rows={4}
						value={form.description}
						onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
					/>
					<label className="flex items-center gap-2 text-sm">
						<input
							type="checkbox"
							checked={form.waitlistEnabled}
							onChange={(e) =>
								setForm((f) => ({ ...f, waitlistEnabled: e.target.checked }))
							}
						/>
						Waitlist when full
					</label>
					<label className="flex items-center gap-2 text-sm">
						<input
							type="checkbox"
							checked={form.allowGuests}
							onChange={(e) =>
								setForm((f) => ({ ...f, allowGuests: e.target.checked }))
							}
						/>
						Allow guest RSVPs (public events)
					</label>
					<input
						className="rounded-md border-gray-300"
						placeholder="Reminder hours before start"
						value={form.reminderHoursBefore}
						onChange={(e) =>
							setForm((f) => ({ ...f, reminderHoursBefore: e.target.value }))
						}
					/>
				</div>
				<Button type="button" onClick={() => void save()}>
					{form.id ? "Save draft" : "Create draft"}
				</Button>
				<ul className="divide-y rounded-md border">
					{events.map((e) => (
						<li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
							<span>
								{e.title} ({e.status})
								{e.registrationCounts && (
									<span className="text-gray-500">
										{" "}
										· {e.registrationCounts.going} going,{" "}
										{e.registrationCounts.waitlisted} waitlist
									</span>
								)}
							</span>
							<span className="flex gap-2">
								<button type="button" className="text-indigo-600" onClick={() => edit(e)}>
									Edit
								</button>
								{e.status === "published" && e.slug && (
									<Link
										to={`/dashboard/events/${e.slug}/check-in`}
										className="text-indigo-600"
									>
										Check-in
									</Link>
								)}
								{e.status === "draft" && (
									<button
										type="button"
										className="text-green-700"
										onClick={() => void post({ action: "publish", id: e.id })}
									>
										Publish
									</button>
								)}
								{e.status === "published" && (
									<button
										type="button"
										className="text-amber-700"
										onClick={() => void post({ action: "cancel", id: e.id })}
									>
										Cancel
									</button>
								)}
								<button
									type="button"
									className="text-gray-600"
									onClick={() => void post({ action: "archive", id: e.id })}
								>
									Archive
								</button>
							</span>
						</li>
					))}
				</ul>
			</div>
		</main>
	);
}