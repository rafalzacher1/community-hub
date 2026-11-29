import { can, type PermissionUser } from "../permissions";
import { listMemberProfileFieldDefs } from "../custom-fields/defs.server";
import { loadMemberFieldValues, saveMemberFieldValues } from "../custom-fields/values.server";
import type { CustomFieldDefRow } from "../custom-fields/types";
import {
	fieldVisibleToViewer,
	resolveProfileViewerRole,
} from "../custom-fields/visibility.server";
import type { DirectoryVisibility } from "../custom-fields/types";

export type MemberProfileBasics = {
	id: number;
	firstName: string | null;
	lastName: string | null;
	email: string;
	phone: string | null;
	bio: string | null;
	photoKey: string | null;
	directoryVisibility: DirectoryVisibility;
	emailVerified: boolean;
};

export type ProfileFieldPublic = {
	id: number;
	key: string;
	label: string;
	type: CustomFieldDefRow["type"];
	required: boolean;
	visibility: CustomFieldDefRow["visibility"];
	options: string[];
	value: string;
};

export type MemberProfileView = MemberProfileBasics & {
	customFields: ProfileFieldPublic[];
	photoUrl: string | null;
	canEdit: boolean;
};

export async function loadMemberBasics(
	db: D1Database,
	memberId: number,
): Promise<MemberProfileBasics | null> {
	const row = await db
		.prepare(
			`SELECT id, email, first_name, last_name, phone, bio, photo_key,
       directory_visibility, email_verified_at
       FROM members WHERE id = ? AND deleted_at IS NULL`,
		)
		.bind(memberId)
		.first<Record<string, unknown>>();
	if (!row) return null;
	const dv = String(row.directory_visibility ?? "members");
	const directoryVisibility: DirectoryVisibility =
		dv === "hidden" || dv === "public" ? dv : "members";
	return {
		id: Number(row.id),
		firstName: row.first_name != null ? String(row.first_name) : null,
		lastName: row.last_name != null ? String(row.last_name) : null,
		email: String(row.email),
		phone: row.phone != null ? String(row.phone) : null,
		bio: row.bio != null ? String(row.bio) : null,
		photoKey: row.photo_key != null ? String(row.photo_key) : null,
		directoryVisibility,
		emailVerified: row.email_verified_at != null,
	};
}

export async function isPublicDirectoryEnabled(db: D1Database): Promise<boolean> {
	const row = await db
		.prepare(`SELECT value FROM settings WHERE key = 'directory_public_enabled'`)
		.first<{ value: string }>();
	if (!row) return true;
	return String(row.value).toLowerCase() !== "false";
}

export function memberPhotoUrl(memberId: number): string {
	return `/api/member-photo/${memberId}`;
}

export function filterDefsForViewer(
	defs: CustomFieldDefRow[],
	viewer: ReturnType<typeof resolveProfileViewerRole>,
): CustomFieldDefRow[] {
	return defs.filter((d) => fieldVisibleToViewer(d.visibility, viewer));
}

export async function buildMemberProfileView(
	db: D1Database,
	targetMemberId: number,
	viewer: PermissionUser | null,
	viewerId: number | null,
): Promise<MemberProfileView | null> {
	const basics = await loadMemberBasics(db, targetMemberId);
	if (!basics) return null;

	const role = resolveProfileViewerRole({
		viewerId,
		targetMemberId,
		viewer,
	});

	if (role === "member" && basics.directoryVisibility === "hidden") {
		return null;
	}

	const allDefs = await listMemberProfileFieldDefs(db);
	const defs = filterDefsForViewer(allDefs, role);
	const values = await loadMemberFieldValues(db, targetMemberId, allDefs);

	const customFields: ProfileFieldPublic[] = defs.map((d) => ({
		id: d.id,
		key: d.key,
		label: d.label,
		type: d.type,
		required: d.required,
		visibility: d.visibility,
		options: d.options,
		value: values[d.key] ?? "",
	}));

	const canEdit =
		viewerId === targetMemberId &&
		viewer != null &&
		can(viewer, "edit_own_profile", {
			ownerId: targetMemberId,
			fieldScope: "basic",
		});

	const photoVisible =
		basics.photoKey &&
		(role === "owner" ||
			role === "admin" ||
			(basics.directoryVisibility !== "hidden" &&
				(role === "directory" || role === "member")));

	return {
		...basics,
		customFields,
		photoUrl: photoVisible ? memberPhotoUrl(targetMemberId) : null,
		canEdit: Boolean(canEdit),
	};
}

export type UpdateOwnProfileInput = {
	firstName?: string | null;
	lastName?: string | null;
	phone?: string | null;
	bio?: string | null;
	directoryVisibility?: DirectoryVisibility;
	customFields?: Record<string, unknown>;
};

export async function updateOwnMemberProfile(
	db: D1Database,
	memberId: number,
	input: UpdateOwnProfileInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
	const now = new Date().toISOString();
	const firstName = input.firstName?.trim() ?? null;
	const lastName = input.lastName?.trim() ?? null;
	const phone = input.phone?.trim() ?? null;
	const bio = input.bio?.trim() ?? null;
	let directoryVisibility = input.directoryVisibility;
	if (
		directoryVisibility &&
		!["hidden", "members", "public"].includes(directoryVisibility)
	) {
		return { ok: false, error: "Invalid directory visibility." };
	}

	await db
		.prepare(
			`UPDATE members SET first_name = ?, last_name = ?, phone = ?, bio = ?,
       directory_visibility = COALESCE(?, directory_visibility), updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
		)
		.bind(
			firstName,
			lastName,
			phone,
			bio,
			directoryVisibility ?? null,
			now,
			memberId,
		)
		.run();

	const defs = await listMemberProfileFieldDefs(db);
	if (input.customFields && defs.length > 0) {
		const saved = await saveMemberFieldValues(
			db,
			memberId,
			defs,
			input.customFields,
		);
		if (!saved.ok) return saved;
	}

	return { ok: true };
}

export type DirectoryListEntry = {
	id: number;
	firstName: string | null;
	lastName: string | null;
	email: string | null;
	photoUrl: string | null;
};

export async function listDirectoryMembers(
	db: D1Database,
	viewer: PermissionUser | null,
	forPublicSite: boolean,
): Promise<DirectoryListEntry[]> {
	const publicOk = forPublicSite && (await isPublicDirectoryEnabled(db));
	const isAdmin = Boolean(viewer && can(viewer, "view_admin_directory"));
	const isMember = Boolean(viewer && can(viewer, "view_member_directory"));

	if (!publicOk && !isAdmin && !isMember) return [];

	let sql = `SELECT id, first_name, last_name, email, photo_key, directory_visibility
    FROM members WHERE deleted_at IS NULL AND account_status = 'active'`;
	if (!isAdmin) {
		if (publicOk) {
			sql += ` AND directory_visibility IN ('members', 'public')`;
		} else {
			sql += ` AND directory_visibility IN ('members', 'public')`;
		}
		if (!isMember && publicOk) {
			sql += ` AND directory_visibility = 'public'`;
		}
	}
	sql += ` ORDER BY last_name, first_name LIMIT 200`;

	const res = await db.prepare(sql).all<Record<string, unknown>>();
	return (res.results ?? []).map((r) => ({
		id: Number(r.id),
		firstName: r.first_name != null ? String(r.first_name) : null,
		lastName: r.last_name != null ? String(r.last_name) : null,
		email: isAdmin ? String(r.email) : null,
		photoUrl:
			r.photo_key != null ? memberPhotoUrl(Number(r.id)) : null,
	}));
}