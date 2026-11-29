import {
	AuditAction,
	readAuditEnv,
	writeAuditFromRequest,
	type AuditHashEnv,
} from "./audit.server";
import {
	countSiteAdmins,
	getMemberAuditSnapshot,
	setMemberSiteRole,
	type SetSiteRoleResult,
} from "./db.server";

export type PromoteDemoteResult =
	| { ok: true }
	| { ok: false; code: "not_found" | "last_admin" | "forbidden" | "already" };

export async function promoteToSiteAdmin(
	db: D1Database,
	request: Request,
	actorId: number,
	targetId: number,
	env: AuditHashEnv,
): Promise<PromoteDemoteResult> {
	const before = await getMemberAuditSnapshot(db, targetId);
	if (!before) return { ok: false, code: "not_found" };
	if (before.siteRole === "site_admin") return { ok: false, code: "already" };

	const result = await setMemberSiteRole(db, targetId, "site_admin");
	if (result !== "ok") return { ok: false, code: "not_found" };

	const after = await getMemberAuditSnapshot(db, targetId);
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId,
			action: AuditAction.MEMBER_ROLE_CHANGED,
			entityType: "member",
			entityId: targetId,
			before,
			after,
		},
		env,
	);
	return { ok: true };
}

export async function demoteFromSiteAdmin(
	db: D1Database,
	request: Request,
	actorId: number,
	targetId: number,
	env: AuditHashEnv,
): Promise<PromoteDemoteResult> {
	const before = await getMemberAuditSnapshot(db, targetId);
	if (!before) return { ok: false, code: "not_found" };
	if (before.siteRole !== "site_admin") return { ok: false, code: "already" };

	const result: SetSiteRoleResult = await setMemberSiteRole(
		db,
		targetId,
		"member",
	);
	if (result === "last_admin") return { ok: false, code: "last_admin" };
	if (result !== "ok") return { ok: false, code: "not_found" };

	const after = await getMemberAuditSnapshot(db, targetId);
	await writeAuditFromRequest(
		db,
		request,
		{
			actorId,
			action: AuditAction.MEMBER_ROLE_CHANGED,
			entityType: "member",
			entityId: targetId,
			before,
			after,
		},
		env,
	);
	return { ok: true };
}

export { countSiteAdmins };