import { useEffect, useState } from "react";
import type { Route } from "./+types/route";
import {
	requireCanSession,
	type DbSessionContext,
} from "../../../lib/auth.server";
import { listAllGroupsForAdmin } from "../../../lib/groups/groups.server";
import type {
	GroupJoinPolicy,
	GroupKind,
	GroupRow,
	GroupVisibility,
} from "../../../lib/groups/types";
import { GROUP_KINDS, GROUP_JOIN_POLICIES, GROUP_VISIBILITIES } from "../../../lib/groups/types";
import Button from "../../../components/ui/Button";
import Loading from "../../../components/Loading";

export function meta() {
	return [{ title: "Groups" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	await requireCanSession(
		request,
		context as DbSessionContext,
		"create_archive_groups",
	);
	const groups = await listAllGroupsForAdmin(context.cloudflare.env.DB);
	return { groups };
}

export default function DashboardGroupsPage({ loaderData }: Route.ComponentProps) {
	const [groups, setGroups] = useState<GroupRow[]>(loaderData.groups ?? []);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const [form, setForm] = useState<{
		id: number;
		name: string;
		slug: string;
		kind: GroupKind;
		description: string;
		visibility: GroupVisibility;
		joinPolicy: GroupJoinPolicy;
		parentGroupId: string;
		membershipTypeIds: string;
	}>({
		id: 0,
		name: "",
		slug: "",
		kind: "group",
		description: "",
		visibility: "members",
		joinPolicy: "open",
		parentGroupId: "",
		membershipTypeIds: "",
	});

	const refresh = async () => {
		setLoading(true);
		try {
			const res = await fetch("/api/groups");
			if (!res.ok) throw new Error("fetch");
			setGroups((await res.json()) as GroupRow[]);
		} catch {
			setError("Failed to load groups");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (!loaderData.groups?.length) void refresh();
	}, []);

	const save = async (archive?: boolean) => {
		setError("");
		const typeIds = form.membershipTypeIds
			.split(",")
			.map((s) => Number.parseInt(s.trim(), 10))
			.filter((n) => Number.isInteger(n));
		const payload =
			archive && form.id
				? { action: "archive", id: form.id }
				: form.id
					? {
							action: "update",
							id: form.id,
							name: form.name,
							slug: form.slug || undefined,
							kind: form.kind,
							description: form.description,
							visibility: form.visibility,
							joinPolicy: form.joinPolicy,
							parentGroupId: form.parentGroupId ? Number(form.parentGroupId) : null,
							membershipTypeIds: typeIds,
						}
					: {
							action: "create",
							name: form.name,
							slug: form.slug || undefined,
							kind: form.kind,
							description: form.description,
							visibility: form.visibility,
							joinPolicy: form.joinPolicy,
							parentGroupId: form.parentGroupId ? Number(form.parentGroupId) : null,
							membershipTypeIds: typeIds,
						};
		const res = await fetch("/api/groups", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
		});
		const data = (await res.json()) as { error?: string };
		if (!res.ok) {
			setError(data.error ?? "Save failed");
			return;
		}
		setForm({
			id: 0,
			name: "",
			slug: "",
			kind: "group",
			description: "",
			visibility: "members",
			joinPolicy: "open",
			parentGroupId: "",
			membershipTypeIds: "",
		});
		await refresh();
	};

	const edit = (g: GroupRow) => {
		setForm({
			id: g.id,
			name: g.name,
			slug: g.slug,
			kind: g.kind,
			description: g.description ?? "",
			visibility: g.visibility,
			joinPolicy: g.joinPolicy,
			parentGroupId: g.parentGroupId != null ? String(g.parentGroupId) : "",
			membershipTypeIds: g.membershipTypeIds.join(","),
		});
	};

	if (loading && groups.length === 0) return <Loading />;

	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-4xl space-y-10">
				<h2 className="text-base font-semibold text-gray-900">Groups</h2>
				{error && <p className="text-sm text-red-600">{error}</p>}

				<div className="grid gap-4 sm:grid-cols-2">
					<label className="text-sm">
						Name
						<input
							className="mt-1 block w-full rounded-md border-gray-300"
							value={form.name}
							onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
						/>
					</label>
					<label className="text-sm">
						Slug
						<input
							className="mt-1 block w-full rounded-md border-gray-300"
							value={form.slug}
							onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
						/>
					</label>
					<label className="text-sm">
						Kind
						<select
							className="mt-1 block w-full rounded-md border-gray-300"
							value={form.kind}
							onChange={(e) =>
								setForm((f) => ({ ...f, kind: e.target.value as GroupKind }))
							}
						>
							{GROUP_KINDS.map((k) => (
								<option key={k} value={k}>
									{k}
								</option>
							))}
						</select>
					</label>
					<label className="text-sm">
						Visibility
						<select
							className="mt-1 block w-full rounded-md border-gray-300"
							value={form.visibility}
							onChange={(e) =>
								setForm((f) => ({
									...f,
									visibility: e.target.value as GroupVisibility,
								}))
							}
						>
							{GROUP_VISIBILITIES.map((v) => (
								<option key={v} value={v}>
									{v}
								</option>
							))}
						</select>
					</label>
					<label className="text-sm">
						Join policy
						<select
							className="mt-1 block w-full rounded-md border-gray-300"
							value={form.joinPolicy}
							onChange={(e) =>
								setForm((f) => ({
									...f,
									joinPolicy: e.target.value as GroupJoinPolicy,
								}))
							}
						>
							{GROUP_JOIN_POLICIES.map((p) => (
								<option key={p} value={p}>
									{p}
								</option>
							))}
						</select>
					</label>
					<label className="text-sm">
						Parent group id
						<input
							className="mt-1 block w-full rounded-md border-gray-300"
							value={form.parentGroupId}
							onChange={(e) => setForm((f) => ({ ...f, parentGroupId: e.target.value }))}
						/>
					</label>
					<label className="col-span-full text-sm">
						Allowed membership type ids (comma-separated, empty = any)
						<input
							className="mt-1 block w-full rounded-md border-gray-300"
							value={form.membershipTypeIds}
							onChange={(e) =>
								setForm((f) => ({ ...f, membershipTypeIds: e.target.value }))
							}
						/>
					</label>
					<label className="col-span-full text-sm">
						Description
						<textarea
							className="mt-1 block w-full rounded-md border-gray-300"
							rows={3}
							value={form.description}
							onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
						/>
					</label>
				</div>
				<div className="flex gap-2">
					<Button type="button" onClick={() => void save()}>
						{form.id ? "Save group" : "Create group"}
					</Button>
					{form.id ? (
						<Button type="button" variant="secondary" onClick={() => void save(true)}>
							Archive
						</Button>
					) : null}
				</div>

				<ul className="divide-y border rounded-md">
					{groups.map((g) => (
						<li key={g.id} className="flex items-center justify-between px-3 py-2 text-sm">
							<span>
								{g.name}{" "}
								{g.archivedAt ? (
									<span className="text-gray-500">(archived)</span>
								) : null}
							</span>
							<button type="button" className="text-indigo-600" onClick={() => edit(g)}>
								Edit
							</button>
						</li>
					))}
				</ul>
			</div>
		</main>
	);
}