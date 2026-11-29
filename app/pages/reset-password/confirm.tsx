import { useState } from "react";
import type { Route } from "./+types/confirm";
import { Link, useSearchParams } from "react-router";
import { allowPublicContent } from "../../lib/auth.server";

export function meta() {
	return [{ title: "Choose a new password" }];
}

export async function loader() {
	allowPublicContent("auth_account_recovery");
	return {};
}

export default function ResetPasswordConfirmPage(_props: Route.ComponentProps) {
	const [params] = useSearchParams();
	const token = params.get("token") ?? "";
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [error, setError] = useState("");
	const [done, setDone] = useState(false);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError("");
		if (password !== confirm) {
			setError("Passwords do not match.");
			return;
		}
		const response = await fetch("/api/reset-password", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action: "confirm", token, password }),
		});
		const data = (await response.json()) as { message?: string };
		if (!response.ok) {
			setError(data.message ?? "Reset failed.");
			return;
		}
		setDone(true);
	};

	if (!token) {
		return (
			<div className="mx-auto max-w-md px-4 py-24 text-center text-gray-600">
				Invalid reset link.
			</div>
		);
	}

	return (
		<div className="flex min-h-full flex-col justify-center py-12 sm:px-6 lg:px-8">
			<div className="sm:mx-auto sm:w-full sm:max-w-md">
				<h2 className="text-center text-2xl font-bold text-gray-900">Set a new password</h2>
			</div>
			<div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
				{done ? (
					<p className="text-center text-gray-600">
						Password updated.{" "}
						<Link to="/login" className="text-indigo-600 font-semibold">
							Sign in
						</Link>
					</p>
				) : (
					<form onSubmit={handleSubmit} className="space-y-4 bg-white p-6 shadow sm:rounded-lg">
						<div>
							<label htmlFor="password" className="block text-sm font-medium text-gray-900">
								New password
							</label>
							<input
								id="password"
								type="password"
								required
								minLength={12}
								className="mt-1 block w-full rounded-md border-0 py-1.5 ring-1 ring-inset ring-gray-300"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
							/>
						</div>
						<div>
							<label htmlFor="confirm" className="block text-sm font-medium text-gray-900">
								Confirm password
							</label>
							<input
								id="confirm"
								type="password"
								required
								minLength={12}
								className="mt-1 block w-full rounded-md border-0 py-1.5 ring-1 ring-inset ring-gray-300"
								value={confirm}
								onChange={(e) => setConfirm(e.target.value)}
							/>
						</div>
						<button
							type="submit"
							className="w-full rounded-md bg-indigo-600 py-2 text-sm font-semibold text-white"
						>
							Update password
						</button>
						{error && <p className="text-sm text-red-600">{error}</p>}
					</form>
				)}
			</div>
		</div>
	);
}