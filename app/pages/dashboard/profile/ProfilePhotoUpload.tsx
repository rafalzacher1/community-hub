import { useState } from "react";

export function ProfilePhotoUpload({ memberId }: { memberId: number }) {
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (!file) return;
		setError(null);
		setBusy(true);
		try {
			const body = new FormData();
			body.append("photo", file);
			const res = await fetch(`/api/member-photo/${memberId}`, {
				method: "POST",
				body,
				credentials: "same-origin",
			});
			const data = (await res.json()) as { error?: string };
			if (!res.ok) {
				setError(data.error ?? "Upload failed");
				return;
			}
			window.location.reload();
		} catch {
			setError("Upload failed");
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="text-sm">
			<label className="font-medium text-indigo-600 hover:text-indigo-500">
				<input
					type="file"
					accept="image/jpeg,image/png,image/webp"
					className="sr-only"
					disabled={busy}
					onChange={onChange}
				/>
				{busy ? "Uploading…" : "Upload photo (JPEG/PNG/WebP, max 2 MB)"}
			</label>
			{error ? <p className="mt-1 text-red-600">{error}</p> : null}
		</div>
	);
}