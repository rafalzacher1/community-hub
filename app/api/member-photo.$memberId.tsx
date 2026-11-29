import type { Route } from "./+types/member-photo.$memberId";
import ApiResourceRoute from "../lib/api-resource";
import { apiRouteHeaders } from "../lib/api-route.server";
import { jsonError, jsonResponse } from "../lib/api";
import {
	assertCsrf,
	buildPermissionUser,
	requireCanSession,
	type DbSessionContext,
} from "../lib/auth.server";
import { can } from "../lib/permissions";
import {
	deleteMemberPhotoIfExists,
	extForMime,
	memberPhotoR2Key,
	putMemberPhoto,
	validateProfilePhotoBytes,
} from "../lib/profile-photo.server";
import { buildMemberProfileView, loadMemberBasics } from "../lib/services/profile.server";

type R2Context = DbSessionContext & {
	cloudflare: { env: { DB: D1Database; ASSETS: R2Bucket } };
};

export async function loader({ context, request, params }: Route.LoaderArgs) {
	const memberId = Number(params.memberId);
	if (!Number.isFinite(memberId)) return jsonError("Not found", 404);

	let viewerId: number | null = null;
	let permUser = null;
	try {
		const session = await requireCanSession(
			request,
			context as DbSessionContext,
			"view_public",
		);
		viewerId = session.dbUser.id;
		permUser = session.permissionUser;
	} catch {
		/* anonymous allowed when directory is public */
	}

	const view = await buildMemberProfileView(
		context.cloudflare.env.DB,
		memberId,
		permUser,
		viewerId,
	);
	const basics = view ?? (await loadMemberBasics(context.cloudflare.env.DB, memberId));
	if (!view && !basics) return jsonError("Not found", 404);
	if (!view && basics) {
		if (basics.directoryVisibility !== "public") return jsonError("Forbidden", 403);
	}

	if (!basics?.photoKey) return jsonError("Not found", 404);

	const bucket = context.cloudflare.env.ASSETS;
	const obj = await bucket.get(basics.photoKey);
	if (!obj) return jsonError("Not found", 404);

	const headers = new Headers();
	obj.writeHttpMetadata(headers);
	headers.set("cache-control", "private, max-age=300");
	return new Response(obj.body, { status: 200, headers });
}

export async function action({ context, request, params }: Route.ActionArgs) {
	if (request.method !== "POST") return jsonError("Method not allowed", 405);
	const csrf = assertCsrf(request);
	if (csrf) return csrf;
	const memberId = Number(params.memberId);
	if (!Number.isFinite(memberId)) return jsonError("Not found", 404);

	const { dbUser } = await requireCanSession(
		request,
		context as R2Context,
		"edit_own_profile",
	);
	if (dbUser.id !== memberId) {
		const pu = await buildPermissionUser(context.cloudflare.env.DB, dbUser);
		if (!can(pu, "manage_members_crud", { ownerId: memberId })) {
			return jsonError("Forbidden", 403);
		}
	}

	const form = await request.formData();
	const file = form.get("photo");
	if (!(file instanceof File)) return jsonError("Missing photo file", 400);
	const buf = new Uint8Array(await file.arrayBuffer());
	const validated = validateProfilePhotoBytes(buf, file.type);
	if (!validated.ok) return jsonError(validated.error, 400);

	const ext = extForMime(validated.mime);
	const key = memberPhotoR2Key(memberId, ext);
	const bucket = context.cloudflare.env.ASSETS;
	const basics = await loadMemberBasics(context.cloudflare.env.DB, memberId);
	await deleteMemberPhotoIfExists(bucket, basics?.photoKey);
	await putMemberPhoto(bucket, key, validated.bytes, validated.mime);

	const now = new Date().toISOString();
	await context.cloudflare.env.DB
		.prepare(`UPDATE members SET photo_key = ?, updated_at = ? WHERE id = ?`)
		.bind(key, now, memberId)
		.run();

	return jsonResponse({ ok: true, photoUrl: `/api/member-photo/${memberId}` });
}

export const headers = apiRouteHeaders;
export default ApiResourceRoute;