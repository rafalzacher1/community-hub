import { useState } from "react";

type GroupOption = { id: number; name: string };

export function BulkAddToGroup({
	groups,
	selectedIds,
}: {
	groups: GroupOption[];
	selectedIds: number[];
}) {
	const [groupId, setGroupId] = useState(groups[0]?.id ?? 0);
	const [results, setResults] = useState<{ memberId: number; message: string }[] | null>(
		null,
	);
	const [busy, setBusy] = useState(false);

	if (selectedIds.length === 0) return null;

	async function submit() {
		setBusy(true);
		setResults(null);
		try {
			const res = await fetch("/api/group-bulk-add", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				credentials: "same-origin",
				body: JSON.stringify({ groupId, memberIds: selectedIds }),
			});
			const data = (await res.json()) as {
				results?: { memberId: number; ok: boolean; message: string }[];
				error?: string;
			};
			if (!res.ok) {
				setResults([{ memberId: 0, message: data.error ?? "Failed" }]);
				return;
			}
			setResults(
				(data.results ?? []).map((r) => ({
					memberId: r.memberId,
					message: r.message,
				})),
			);
		} catch {
			setResults([{ memberId: 0, message: "Request failed" }]);
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="mt-6 rounded-md border border-gray-200 bg-gray-50 p-4 text-sm">
			<h3 className="font-semibold text-gray-900">Bulk add to group</h3>
			<p className="mt-1 text-gray-600">{selectedIds.length} member(s) selected</p>
			<div className="mt-2 flex flex-wrap items-center gap-2">
				<select
					value={groupId}
					onChange={(e) => setGroupId(Number(e.target.value))}
					className="rounded-md border px-2 py-1"
				>
					{groups.map((g) => (
						<option key={g.id} value={g.id}>
							{g.name}
						</option>
					))}
				</select>
				<button
					type="button"
					disabled={busy || !groupId}
					onClick={() => void submit()}
					className="rounded-md bg-indigo-600 px-3 py-1 text-white disabled:opacity-50"
				>
					{busy ? "Adding…" : "Add to group"}
				</button>
			</div>
			{results ? (
				<ul className="mt-3 max-h-40 overflow-y-auto text-xs text-gray-700">
					{results.map((r) => (
						<li key={r.memberId}>
							{r.memberId ? `#${r.memberId}` : ""} {r.message}
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}