import { useEffect, useState } from "react";
import type { Route } from "./+types/route";
import { requireCanSession, type DbSessionContext } from "../../../lib/auth.server";
import { loadGroupAccessContext } from "../../../lib/groups/access.server";
import {
	canUseModerationFilter,
	defaultModerationFilter,
} from "../../../lib/forum/moderation-scope.server";
import Button from "../../../components/ui/Button";

export function meta() {
	return [{ title: "Forum moderation" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser, permissionUser } = await requireCanSession(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	await loadGroupAccessContext(db, dbUser.id);
	const filter = defaultModerationFilter(permissionUser);
	if (filter.groupId === -1 || !canUseModerationFilter(permissionUser, filter)) {
		throw new Response("Forbidden", { status: 403 });
	}
	const modGroups = Object.entries(permissionUser.group_roles)
		.filter(([, r]) => r === "admin" || r === "moderator")
		.map(([id]) => Number(id));
	return {
		isSiteAdmin: permissionUser.site_role === "site_admin",
		canPickAll: permissionUser.site_role === "site_admin",
		canPickSite: permissionUser.site_role === "site_admin" || permissionUser.is_site_moderator,
		modGroups,
		defaultScope:
			filter.groupId === "all"
				? "all"
				: filter.groupId == null
					? "site"
					: String(filter.groupId),
	};
}

type QueueItem = {
	id: number;
	reason: string;
	threadId: number;
	threadTitle: string;
	postId: number;
	groupId: number | null;
};

type LogItem = {
	id: number;
	action: string;
	threadId: number | null;
	postId: number | null;
	createdAt: string;
};

export default function ForumModerationDashboard({ loaderData }: Route.ComponentProps) {
	const [scope, setScope] = useState(loaderData.defaultScope);
	const [queue, setQueue] = useState<QueueItem[]>([]);
	const [log, setLog] = useState<LogItem[]>([]);
	const [message, setMessage] = useState("");

	const load = async () => {
		const res = await fetch(`/api/forum/moderation?scope=${encodeURIComponent(scope)}`);
		if (!res.ok) {
			setMessage("Failed to load moderation data.");
			return;
		}
		const data = (await res.json()) as { queue: QueueItem[]; log: LogItem[] };
		setQueue(data.queue);
		setLog(data.log);
	};

	useEffect(() => {
		void load();
	}, [scope]);

	const act = async (
		reportId: number,
		threadId: number,
		postId: number,
		action: "hide_post" | "remove_post" | "lock_thread" | "dismiss_report",
	) => {
		setMessage("");
		const res = await fetch("/api/forum/moderation", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action, reportId, threadId, postId }),
		});
		const data = (await res.json()) as { error?: string };
		if (!res.ok) {
			setMessage(data.error ?? "Action failed");
			return;
		}
		await load();
	};

	return (
		<main className="px-4 py-16 sm:px-6">
			<div className="mx-auto max-w-4xl space-y-6">
				<h1 className="text-lg font-semibold">Forum moderation</h1>
				<div className="flex flex-wrap gap-2 text-sm">
					{loaderData.canPickAll && (
						<button
							type="button"
							className={scope === "all" ? "font-semibold" : "text-indigo-600"}
							onClick={() => setScope("all")}
						>
							All
						</button>
					)}
					{loaderData.canPickSite && (
						<button
							type="button"
							className={scope === "site" ? "font-semibold" : "text-indigo-600"}
							onClick={() => setScope("site")}
						>
							Site forum
						</button>
					)}
					{loaderData.modGroups.map((gid) => (
						<button
							key={gid}
							type="button"
							className={scope === String(gid) ? "font-semibold" : "text-indigo-600"}
							onClick={() => setScope(String(gid))}
						>
							Group {gid}
						</button>
					))}
					<Button type="button" onClick={() => void load()}>
						Refresh
					</Button>
				</div>
				{message && <p className="text-sm text-gray-700">{message}</p>}

				<section>
					<h2 className="text-sm font-medium">Open reports</h2>
					<ul className="mt-2 divide-y rounded border text-sm">
						{queue.length === 0 ? (
							<li className="px-3 py-3 text-gray-500">No open reports.</li>
						) : (
							queue.map((r) => (
								<li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
									<span>
										<strong>{r.threadTitle}</strong> · post #{r.postId} — {r.reason}
									</span>
									<span className="flex flex-wrap gap-2">
										<button
											type="button"
											className="text-amber-700"
											onClick={() => void act(r.id, r.threadId, r.postId, "hide_post")}
										>
											Hide
										</button>
										<button
											type="button"
											className="text-red-700"
											onClick={() => void act(r.id, r.threadId, r.postId, "remove_post")}
										>
											Remove
										</button>
										<button
											type="button"
											className="text-indigo-600"
											onClick={() => void act(r.id, r.threadId, r.postId, "lock_thread")}
										>
											Lock thread
										</button>
										<button
											type="button"
											className="text-gray-600"
											onClick={() => void act(r.id, r.threadId, r.postId, "dismiss_report")}
										>
											Dismiss
										</button>
									</span>
								</li>
							))
						)}
					</ul>
				</section>

				<section>
					<h2 className="text-sm font-medium">Moderation log</h2>
					<ul className="mt-2 divide-y rounded border text-xs">
						{log.map((row) => (
							<li key={row.id} className="px-3 py-2 text-gray-700">
								{row.createdAt} — {row.action}
								{row.threadId != null && ` · thread #${row.threadId}`}
								{row.postId != null && ` · post #${row.postId}`}
							</li>
						))}
					</ul>
				</section>
			</div>
		</main>
	);
}