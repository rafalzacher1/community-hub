import type { Route } from "./+types/application-pending";
import { allowPublicContent } from "../lib/auth.server";

export function meta() {
	return [{ title: "Membership pending" }];
}

export async function loader() {
	allowPublicContent("view_public");
	return {};
}

export default function ApplicationPendingPage() {
	return (
		<div className="mx-auto max-w-lg px-4 py-24 text-center">
			<h1 className="text-2xl font-semibold text-gray-900">Membership pending approval</h1>
			<p className="mt-4 text-gray-600">
				Your application is waiting for an admin review. You will gain access to members-only
				areas once approved.
			</p>
		</div>
	);
}