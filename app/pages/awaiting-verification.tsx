import type { Route } from "./+types/awaiting-verification";
import { allowPublicContent } from "../lib/auth.server";

export function meta() {
	return [{ title: "Verify your email" }];
}

export async function loader() {
	allowPublicContent("auth_account_recovery");
	return {};
}

export default function AwaitingVerificationPage() {
	return (
		<div className="mx-auto max-w-lg px-4 py-24 text-center">
			<h1 className="text-2xl font-semibold text-gray-900">Check your email</h1>
			<p className="mt-4 text-gray-600">
				Verify your email using the link we sent you before signing in or accessing member
				areas.
			</p>
		</div>
	);
}