import type { Route } from "./+types/verify-email";
import { Link } from "react-router";
import { allowPublicContent } from "../lib/auth.server";
import { verifyEmailToken } from "../lib/services/signup-flow.server";

export function meta() {
	return [{ title: "Verify email" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent("auth_account_recovery");
	const url = new URL(request.url);
	const token = url.searchParams.get("token")?.trim() ?? "";
	if (!token) {
		return { status: "missing" as const };
	}
	const result = await verifyEmailToken(
		context.cloudflare.env.DB,
		context.cloudflare.env,
		token,
	);
	if (!result.ok) {
		return { status: result.code };
	}
	if (result.autoActivated) {
		return { status: "active" as const };
	}
	return { status: "pending_approval" as const };
}

export default function VerifyEmailPage({ loaderData }: Route.ComponentProps) {
	const { status } = loaderData;
	return (
		<div className="mx-auto max-w-lg px-4 py-24 text-center">
			<h1 className="text-2xl font-semibold text-gray-900">Email verification</h1>
			{status === "active" && (
				<p className="mt-4 text-gray-600">
					Your email is verified and your membership is active. You can sign in now.
				</p>
			)}
			{status === "pending_approval" && (
				<p className="mt-4 text-gray-600">
					Your email is verified. An admin must approve your membership before you can access
					members-only areas.
				</p>
			)}
			{status === "missing" && (
				<p className="mt-4 text-gray-600">This verification link is incomplete.</p>
			)}
			{(status === "invalid" || status === "used" || status === "expired") && (
				<p className="mt-4 text-gray-600">
					This verification link is {status === "expired" ? "expired" : "no longer valid"}.
				</p>
			)}
			<p className="mt-8">
				<Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-500">
					Continue to sign in
				</Link>
			</p>
		</div>
	);
}