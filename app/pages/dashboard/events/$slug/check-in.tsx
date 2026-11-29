import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/check-in";
import { requireCanSession, type DbSessionContext } from "../../../../lib/auth.server";
import {
	canCheckInAttendees,
	canExportAttendees,
	canViewAttendees,
	loadEventViewerContext,
} from "../../../../lib/events/access.server";
import { getEventBySlug } from "../../../../lib/events/events.server";
import Button from "../../../../components/ui/Button";

type Attendee = {
	id: number;
	status: string;
	displayName: string | null;
	email: string | null;
	checkedInAt: string | null;
	checkinToken: string | null;
};

export function meta() {
	return [{ title: "Event check-in" }];
}

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const event = await getEventBySlug(db, params.slug);
	if (!event) throw new Response("Not found", { status: 404 });
	const { permissionUser, dbUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const ctx = await loadEventViewerContext(db, dbUser.id);
	if (!canViewAttendees(permissionUser, event, ctx)) {
		throw new Response("Forbidden", { status: 403 });
	}
	return {
		slug: params.slug,
		title: event.title,
		canCheckIn: canCheckInAttendees(permissionUser, event, ctx),
		canExport: canExportAttendees(permissionUser, event, ctx),
	};
}

export default function EventCheckInPage({ loaderData }: Route.ComponentProps) {
	const { slug, title, canCheckIn, canExport } = loaderData;
	const [q, setQ] = useState("");
	const [tokenInput, setTokenInput] = useState("");
	const [attendees, setAttendees] = useState<Attendee[]>([]);
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);

	const load = useCallback(async () => {
		const params = new URLSearchParams();
		if (q.trim()) params.set("q", q.trim());
		const res = await fetch(`/api/events/${slug}/attendees?${params}`);
		if (!res.ok) {
			setMessage("Failed to load attendees.");
			return;
		}
		const data = (await res.json()) as { attendees: Attendee[] };
		setAttendees(data.attendees);
	}, [slug, q]);

	useEffect(() => {
		void load();
	}, [load]);

	const post = async (payload: Record<string, unknown>) => {
		setBusy(true);
		setMessage("");
		try {
			const res = await fetch(`/api/events/${slug}/attendees`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = (await res.json()) as { error?: string; ok?: boolean };
			if (!res.ok) {
				setMessage(data.error ?? "Request failed");
				return;
			}
			setMessage("Saved.");
			await load();
		} finally {
			setBusy(false);
		}
	};


	const didAutoScan = useRef(false);
	useEffect(() => {
		if (typeof window === "undefined" || !canCheckIn || didAutoScan.current) return;
		const preset = new URLSearchParams(window.location.search).get("token")?.trim();
		if (!preset) return;
		setTokenInput(preset);
		didAutoScan.current = true;
		void (async () => {
			setBusy(true);
			setMessage("");
			try {
				const res = await fetch(`/api/events/${slug}/attendees`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ action: "check_in_token", token: preset }),
				});
				const data = (await res.json()) as { error?: string };
				if (!res.ok) setMessage(data.error ?? "Check-in failed");
				else {
					setMessage("Checked in via QR.");
					await load();
				}
			} finally {
				setBusy(false);
			}
		})();
	}, [canCheckIn, slug, load]);

	return (
		<main className="px-4 py-16 sm:px-6 lg:px-8">
			<div className="mx-auto max-w-4xl space-y-6">
				<div>
					<Link to="/dashboard/events" className="text-sm text-indigo-600">
						← Events
					</Link>
					<h1 className="mt-2 text-lg font-semibold text-gray-900">Check-in: {title}</h1>
				</div>

				{message && <p className="text-sm text-gray-700">{message}</p>}

				{canCheckIn && (
					<section className="space-y-2 rounded-md border p-4">
						<h2 className="text-sm font-medium text-gray-900">QR / token check-in</h2>
						<p className="text-xs text-gray-500">
							Scan a guest&apos;s check-in QR or paste their per-registration token.
						</p>
						<div className="flex flex-wrap gap-2">
							<input
								className="min-w-[240px] flex-1 rounded-md border-gray-300 text-sm"
								placeholder="Check-in token"
								value={tokenInput}
								onChange={(e) => setTokenInput(e.target.value)}
							/>
							<Button
								type="button"
								disabled={busy || !tokenInput.trim()}
								onClick={() =>
									void post({ action: "check_in_token", token: tokenInput.trim() })
								}
							>
								Check in
							</Button>
						</div>
					</section>
				)}

				<section className="space-y-3">
					<div className="flex flex-wrap items-center gap-2">
						<input
							className="rounded-md border-gray-300 text-sm"
							placeholder="Search name or email"
							value={q}
							onChange={(e) => setQ(e.target.value)}
						/>
						<Button type="button" onClick={() => void load()}>
							Search
						</Button>
						{canExport && (
							<a
								className="text-sm text-indigo-600"
								href={`/api/events/${slug}/attendees?format=csv`}
							>
								Export CSV
							</a>
						)}
					</div>
					<ul className="divide-y rounded-md border text-sm">
						{attendees.length === 0 ? (
							<li className="px-3 py-4 text-gray-500">No attendees.</li>
						) : (
							attendees.map((a) => (
								<li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
									<span>
										<span className="font-medium">{a.displayName ?? "Guest"}</span>
										{a.email && <span className="text-gray-500"> · {a.email}</span>}
										<span className="ml-2 capitalize text-gray-600">{a.status}</span>
										{a.checkedInAt && (
											<span className="ml-2 text-xs text-green-700">✓ {a.checkedInAt}</span>
										)}
									</span>
									<span className="flex flex-wrap items-center gap-2">
										{canCheckIn && a.checkinToken && (
											<code className="max-w-[8rem] truncate text-xs text-gray-400" title={a.checkinToken}>
												{a.checkinToken.slice(0, 8)}…
											</code>
										)}
										{canCheckIn && a.status === "going" && (
											<button
												type="button"
												className="text-indigo-600"
												disabled={busy}
												onClick={() => void post({ action: "check_in", registrationId: a.id })}
											>
												Check in
											</button>
										)}
										{canCheckIn && a.status === "going" && (
											<button
												type="button"
												className="text-amber-700"
												disabled={busy}
												onClick={() => void post({ action: "no_show", registrationId: a.id })}
											>
												No-show
											</button>
										)}
									</span>
								</li>
							))
						)}
					</ul>
				</section>
			</div>
		</main>
	);
}