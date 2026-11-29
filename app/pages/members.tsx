import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/members";
import { allowPublicContent } from "../lib/auth.server";

export function meta() {
	return [{ title: "Members" }];
}

export async function loader({ request }: Route.LoaderArgs) {
	allowPublicContent("view_public");
	return {};
}

type DirMember = {
	id: number;
	firstName: string | null;
	lastName: string | null;
	photoUrl: string | null;
};

export default function PublicMembersDirectory() {
	const [members, setMembers] = useState<DirMember[]>([]);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		(async () => {
			try {
				const res = await fetch("/api/directory?public=1");
				if (!res.ok) throw new Error("Failed to load");
				const data = (await res.json()) as { members: DirMember[] };
				setMembers(data.members ?? []);
			} catch {
				setError("Directory unavailable.");
			}
		})();
	}, []);

	return (
		<main className="mx-auto max-w-3xl px-4 py-16">
			<h1 className="text-2xl font-semibold text-gray-900">Public directory</h1>
			<p className="mt-2 text-sm text-gray-600">
				Members who opted into public visibility.{" "}
				<Link to="/login" className="text-indigo-600">
					Sign in
				</Link>{" "}
				to see the full member directory.
			</p>
			{error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
			<ul className="mt-8 divide-y divide-gray-100 rounded-md border border-gray-200">
				{members.map((m) => (
					<li key={m.id} className="flex items-center gap-4 px-4 py-3">
						{m.photoUrl ? (
							<img src={m.photoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
						) : (
							<div className="h-10 w-10 rounded-full bg-gray-100" />
						)}
						<span className="text-sm font-medium text-gray-900">
							{[m.firstName, m.lastName].filter(Boolean).join(" ") || `Member #${m.id}`}
						</span>
					</li>
				))}
			</ul>
		</main>
	);
}