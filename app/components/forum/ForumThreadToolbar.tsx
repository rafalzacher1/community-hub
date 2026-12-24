import { useState } from "react";
import Button from "../ui/Button";

type Props = {
	threadId: number;
	postId: number;
	canReport: boolean;
	canModerate: boolean;
};

export default function ForumThreadToolbar({
	threadId,
	postId,
	canReport,
	canModerate,
}: Props) {
	const [reason, setReason] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);

	const call = async (payload: Record<string, unknown>) => {
		setBusy(true);
		setMessage("");
		try {
			const res = await fetch(`/api/forum/${threadId}`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = (await res.json()) as { error?: string };
			if (!res.ok) {
				setMessage(data.error ?? "Request failed");
				return;
			}
			setMessage("Saved.");
			if (payload.action === "moderate" || payload.action === "report_post") {
				window.location.reload();
			}
		} finally {
			setBusy(false);
		}
	};

	if (!canReport && !canModerate) return null;

	return (
		<div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
			{canReport && (
				<>
					<input
						className="rounded border-gray-300 text-xs"
						placeholder="Report reason"
						value={reason}
						onChange={(e) => setReason(e.target.value)}
					/>
					<Button
						type="button"
						disabled={busy || !reason.trim()}
						onClick={() => void call({ action: "report_post", postId, reason })}
					>
						Report
					</Button>
				</>
			)}
			{canModerate && (
				<>
					<button
						type="button"
						className="text-amber-700"
						disabled={busy}
						onClick={() =>
							void call({
								action: "moderate",
								modAction: "hide_post",
								postId,
							})
						}
					>
						Hide
					</button>
					<button
						type="button"
						className="text-red-700"
						disabled={busy}
						onClick={() =>
							void call({
								action: "moderate",
								modAction: "remove_post",
								postId,
							})
						}
					>
						Remove
					</button>
				</>
			)}
			{message && <span className="text-gray-600">{message}</span>}
		</div>
	);
}