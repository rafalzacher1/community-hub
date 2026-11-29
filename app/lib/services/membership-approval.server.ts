import { readAuditEnv } from "../audit.server";
import {
	activateMembershipRecord,
	getMembershipApprovalSnapshot,
	rejectMembershipRecord,
} from "../membership/signup.server";
import {
	writeMembershipStatusAudit,
	type AdminAuditContext,
} from "../membership/status.server";

export type ApprovalResult =
	| { ok: true }
	| { ok: false; code: "not_found" | "not_pending" };

export async function approvePendingMembership(
	db: D1Database,
	request: Request,
	actorId: number,
	membershipId: number,
	env: ReturnType<typeof readAuditEnv>,
): Promise<ApprovalResult> {
	const before = await getMembershipApprovalSnapshot(db, membershipId);
	if (!before) return { ok: false, code: "not_found" };
	if (before.status !== "pending" || before.endedAt) {
		return { ok: false, code: "not_pending" };
	}
	const transition = await activateMembershipRecord(db, membershipId, actorId, "admin_approved");
	const ctx: AdminAuditContext = { actorId, request, auditEnv: env };
	await writeMembershipStatusAudit(db, ctx, transition);
	return { ok: true };
}

export async function rejectPendingMembership(
	db: D1Database,
	request: Request,
	actorId: number,
	membershipId: number,
	env: ReturnType<typeof readAuditEnv>,
): Promise<ApprovalResult> {
	const before = await getMembershipApprovalSnapshot(db, membershipId);
	if (!before) return { ok: false, code: "not_found" };
	if (before.status !== "pending" || before.endedAt) {
		return { ok: false, code: "not_pending" };
	}
	const transition = await rejectMembershipRecord(db, membershipId, actorId, "admin_rejected");
	const ctx: AdminAuditContext = { actorId, request, auditEnv: env };
	await writeMembershipStatusAudit(db, ctx, transition);
	return { ok: true };
}