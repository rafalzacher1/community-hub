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
	const origin = new URL(request.url).origin;
	const result = await verifyEmailToken(
		context.cloudflare.env.DB,
		context.cloudflare.env,
		token,
		origin,
	);
	if (!result.ok) {
		return { status: result.code };
	}
	return {
		status: result.outcome,
		checkoutUrl: result.checkoutUrl ?? null,
	};
}

export default function VerifyEmailPage({ loaderData }: Route.ComponentProps) {
	const { status, checkoutUrl } = loaderData as {
		status: string;
		checkoutUrl?: string | null;
	};
	return (
		<div className="mx-auto max-w-lg px-4 py-24 text-center">
			<h1 className="text-2xl font-semibold text-gray-900">Email verification</h1>
			{status === "active" && (
				<p className="mt-4 text-gray-600">
					Your email is verified and your membership is active. You can sign in now.
				</p>
			)}
			{status === "pending_payment" && (
				<>
					<p className="mt-4 text-gray-600">
						Your email is verified. Complete payment to activate your membership.
					</p>
					{checkoutUrl ? (
						<p className="mt-6">
							<a
								href={checkoutUrl}
								className="font-semibold text-indigo-600 hover:text-indigo-500"
							>
								Continue to secure checkout →
							</a>
						</p>
					) : null}
				</>
			)}
			{status === "pending_approval" && (
				<p className="mt-4 text-gray-600">
					Your email is verified.
					{checkoutUrl
						? " Complete payment below, then an admin will approve your membership."
						: " An admin must approve your membership before you can access members-only areas."}
				</p>
			)}
			{status === "pending_approval" && checkoutUrl ? (
				<p className="mt-6">
					<a
						href={checkoutUrl}
						className="font-semibold text-indigo-600 hover:text-indigo-500"
					>
						Continue to secure checkout →
					</a>
				</p>
			) : null}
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