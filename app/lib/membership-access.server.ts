import type { PermissionUser } from "./permissions";
import type { User } from "./db.server";

export async function isMemberEmailVerified(
	db: D1Database,
	memberId: number,
): Promise<boolean> {
	const row = await db
		.prepare(`SELECT email_verified_at FROM members WHERE id = ? AND deleted_at IS NULL`)
		.bind(memberId)
		.first<{ email_verified_at: string | null }>();
	return Boolean(row?.email_verified_at);
}

/** Members-only area: site admins always pass; others need verified email + active membership. */
export function canAccessMembersArea(
	user: User,
	permissionUser: PermissionUser,
	emailVerified: boolean,
): boolean {
	if (user.siteRole === "site_admin") return true;
	if (!emailVerified) return false;
	return permissionUser.membership_status === "active";
}