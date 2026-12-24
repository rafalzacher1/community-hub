import { Form, Link, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/profile";
import {
	requireMembersAreaDashboard,
	type DbSessionContext,
} from "../../lib/auth.server";
import {
	buildMemberProfileView,
	updateOwnMemberProfile,
} from "../../lib/services/profile.server";
import {
	getLatestMarketingConsent,
	recordMarketingConsent,
} from "../../lib/consents.server";
import { ProfilePhotoUpload } from "./profile/ProfilePhotoUpload";
import {
	listActiveAnnouncements,
	loadAnnouncementViewerContext,
} from "../../lib/comms/announcements.server";
import { AnnouncementsPanel } from "../../components/AnnouncementsPanel";

export function meta() {
	return [{ title: "My profile" }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
	const { dbUser, permissionUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"view_own_profile",
	);
	const db = context.cloudflare.env.DB;
	const profile = await buildMemberProfileView(
		db,
		dbUser.id,
		permissionUser,
		dbUser.id,
	);
	const marketing = await getLatestMarketingConsent(db, dbUser.id);
	const viewer = await loadAnnouncementViewerContext(db, permissionUser);
	const announcements = await listActiveAnnouncements(db, viewer, "dashboard");
	return { profile, marketing, announcements };
}

export async function action({ context, request }: Route.ActionArgs) {
	const { dbUser, permissionUser } = await requireMembersAreaDashboard(
		request,
		context as DbSessionContext,
		"edit_own_profile",
	);
	const form = await request.formData();
	const intent = String(form.get("intent") ?? "profile");
	const db = context.cloudflare.env.DB;

	if (intent === "consent") {
		const marketing = form.get("marketing") === "on";
		await recordMarketingConsent(
			db,
			dbUser.id,
			marketing,
			"profile_self_service",
		);
		return { ok: true, message: "Consent saved." };
	}

	const customFields: Record<string, unknown> = {};
	for (const [key, value] of form.entries()) {
		if (key.startsWith("cf_")) {
			customFields[key.slice(3)] = String(value);
		}
	}

	const directoryVisibility = String(form.get("directoryVisibility") ?? "");
	const update = await updateOwnMemberProfile(db, dbUser.id, {
		firstName: String(form.get("firstName") ?? ""),
		lastName: String(form.get("lastName") ?? ""),
		phone: String(form.get("phone") ?? ""),
		bio: String(form.get("bio") ?? ""),
		directoryVisibility:
			directoryVisibility === "hidden" ||
			directoryVisibility === "members" ||
			directoryVisibility === "public"
				? directoryVisibility
				: undefined,
		customFields,
	});
	if (!update.ok) {
		return { ok: false, error: update.error };
	}
	void permissionUser;
	return { ok: true, message: "Profile saved." };
}

const inputClass =
	"block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 sm:text-sm";

export default function DashboardProfile({ loaderData }: Route.ComponentProps) {
	const actionData = useActionData<typeof action>();
	const navigation = useNavigation();
	const saving = navigation.state !== "idle";
	const { profile, marketing, announcements } = loaderData;
	if (!profile) {
		return <p className="p-8 text-sm text-gray-600">Profile unavailable.</p>;
	}

	return (
		<main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
			<div className="mx-auto max-w-2xl space-y-10 lg:mx-0 lg:max-w-none">
				<div>
					<h2 className="text-base font-semibold text-gray-900">My profile</h2>
					<p className="mt-1 text-sm text-gray-500">
						Update your basics, custom fields, and how you appear in the directory.
					</p>
					<p className="mt-2 text-sm">
						<Link className="text-indigo-600 hover:text-indigo-500" to="/dashboard/membership">
							Manage membership & renewal →
						</Link>
						{" · "}
						<Link
							className="text-indigo-600 hover:text-indigo-500"
							to="/dashboard/email-preferences"
						>
							Email preferences →
						</Link>
					</p>
				</div>

				{announcements?.length ? <AnnouncementsPanel items={announcements} /> : null}

				{actionData?.message ? (
					<p className="text-sm text-green-700" role="status">
						{actionData.message}
					</p>
				) : null}
				{actionData?.error ? (
					<p className="text-sm text-red-600" role="alert">
						{actionData.error}
					</p>
				) : null}

				<section className="space-y-4">
					<h3 className="text-sm font-semibold text-gray-900">Profile photo</h3>
					{profile.photoUrl ? (
						<img
							src={profile.photoUrl}
							alt=""
							className="h-24 w-24 rounded-full object-cover ring-1 ring-gray-200"
						/>
					) : (
						<div className="flex h-24 w-24 items-center justify-center rounded-full bg-gray-100 text-sm text-gray-500">
							No photo
						</div>
					)}
					<ProfilePhotoUpload memberId={profile.id} />
				</section>

				<Form method="post" className="space-y-6">
					<input type="hidden" name="intent" value="profile" />
					<div className="grid gap-4 sm:grid-cols-2">
						<label className="block text-sm">
							<span className="font-medium text-gray-900">First name</span>
							<input
								name="firstName"
								defaultValue={profile.firstName ?? ""}
								className={`${inputClass} mt-1`}
							/>
						</label>
						<label className="block text-sm">
							<span className="font-medium text-gray-900">Last name</span>
							<input
								name="lastName"
								defaultValue={profile.lastName ?? ""}
								className={`${inputClass} mt-1`}
							/>
						</label>
					</div>
					<label className="block text-sm">
						<span className="font-medium text-gray-900">Email</span>
						<input
							value={profile.email}
							readOnly
							className={`${inputClass} mt-1 bg-gray-50`}
						/>
						<span className="text-xs text-gray-500">
							{profile.emailVerified ? "Verified" : "Unverified — check your inbox."}
						</span>
					</label>
					<label className="block text-sm">
						<span className="font-medium text-gray-900">Phone</span>
						<input
							name="phone"
							defaultValue={profile.phone ?? ""}
							className={`${inputClass} mt-1`}
						/>
					</label>
					<label className="block text-sm">
						<span className="font-medium text-gray-900">Bio</span>
						<textarea
							name="bio"
							rows={4}
							defaultValue={profile.bio ?? ""}
							className={`${inputClass} mt-1`}
						/>
					</label>
					<label className="block text-sm">
						<span className="font-medium text-gray-900">Directory visibility</span>
						<select
							name="directoryVisibility"
							defaultValue={profile.directoryVisibility}
							className={`${inputClass} mt-1`}
						>
							<option value="hidden">Hidden from directory</option>
							<option value="members">Visible to members</option>
							<option value="public">Public (if site allows)</option>
						</select>
					</label>

					{profile.customFields.length > 0 ? (
						<div className="space-y-4 border-t border-gray-200 pt-6">
							<h3 className="text-sm font-semibold text-gray-900">Custom fields</h3>
							{profile.customFields.map((field) => (
								<label key={field.key} className="block text-sm">
									<span className="font-medium text-gray-900">
										{field.label}
										{field.required ? " *" : ""}
									</span>
									{field.type === "long_text" ? (
										<textarea
											name={`cf_${field.key}`}
											required={field.required}
											defaultValue={field.value}
											rows={3}
											className={`${inputClass} mt-1`}
										/>
									) : field.type === "checkbox" ? (
										<input
											type="checkbox"
											name={`cf_${field.key}`}
											value="1"
											defaultChecked={field.value === "1"}
											className="mt-2"
										/>
									) : field.type === "single_select" ? (
										<select
											name={`cf_${field.key}`}
											required={field.required}
											defaultValue={field.value}
											className={`${inputClass} mt-1`}
										>
											<option value="">—</option>
											{field.options.map((o) => (
												<option key={o} value={o}>
													{o}
												</option>
											))}
										</select>
									) : (
										<input
											name={`cf_${field.key}`}
											type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
											required={field.required}
											defaultValue={field.value}
											className={`${inputClass} mt-1`}
										/>
									)}
								</label>
							))}
						</div>
					) : null}

					<button
						type="submit"
						disabled={saving}
						className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
					>
						Save profile
					</button>
				</Form>

				<section className="space-y-4 border-t border-gray-200 pt-8">
					<h3 className="text-sm font-semibold text-gray-900">Your personal data (GDPR)</h3>
					<p className="text-sm text-gray-600">
						Download everything we store about you, or request permanent account deletion (reviewed
						by site admins).
					</p>
					<div className="flex flex-wrap gap-3">
						<a
							href="/api/gdpr/export?format=json"
							className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-gray-300 hover:bg-gray-50"
						>
							Download JSON
						</a>
						<a
							href="/api/gdpr/export?format=csv"
							className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-gray-300 hover:bg-gray-50"
						>
							Download CSV
						</a>
					</div>
					<Form
						method="post"
						action="/api/gdpr/delete-request"
						className="mt-4 max-w-md space-y-3 rounded-md border border-red-100 bg-red-50 p-4"
						onSubmit={(e) => {
							const ok = window.confirm(
								"Request account deletion? Site admins must approve before data is removed.",
							);
							if (!ok) e.preventDefault();
						}}
					>
						<p className="text-sm font-medium text-red-900">Delete my account</p>
						<label className="block text-sm text-red-800">
							Type DELETE to confirm
							<input
								name="confirm"
								required
								className="mt-1 block w-full rounded-md border-red-200 shadow-sm"
								autoComplete="off"
							/>
						</label>
						<button
							type="submit"
							className="rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-500"
						>
							Submit deletion request
						</button>
					</Form>
				</section>

				<Form method="post" className="space-y-3 border-t border-gray-200 pt-8">
					<input type="hidden" name="intent" value="consent" />
					<h3 className="text-sm font-semibold text-gray-900">Email preferences</h3>
					<label className="flex items-center gap-2 text-sm text-gray-700">
						<input
							type="checkbox"
							name="marketing"
							defaultChecked={marketing?.granted ?? false}
						/>
						Send me marketing emails about community news and events
					</label>
					{marketing?.at ? (
						<p className="text-xs text-gray-500">
							Last updated {new Date(marketing.at).toLocaleString()}
						</p>
					) : null}
					<button
						type="submit"
						className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-gray-300 hover:bg-gray-50"
					>
						Save preferences
					</button>
				</Form>
			</div>
		</main>
	);
}