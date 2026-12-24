import { can, type PermissionResource, type PermissionUser } from "../permissions";
import { jsonError } from "../api";
import { requireCanSession, type DbSessionContext, type CanSessionResult } from "../auth.server";
import type { PermissionAction } from "../permissions";
import { getSegment } from "./segments.server";
import type { SegmentRules } from "./segments.types";

export function segmentIsSiteWide(rules: SegmentRules): boolean {
	return !rules.groupIds?.length;
}

export function userCanManageSegment(
	user: PermissionUser,
	rules: SegmentRules,
): boolean {
	const base: PermissionResource = { ownerId: user.id };
	if (segmentIsSiteWide(rules)) {
		return can(user, "create_campaign", { ...base, campaignSiteWide: true });
	}
	for (const groupId of rules.groupIds ?? []) {
		if (can(user, "create_campaign", { ...base, groupId: String(groupId) })) return true;
	}
	return false;
}

export async function requireCampaignComposer(
	request: Request,
	context: DbSessionContext,
	segmentId: number | null | undefined,
): Promise<CanSessionResult> {
	const result = await requireCanSession(request, context, "create_campaign");
	if (segmentId == null || !Number.isInteger(segmentId)) {
		return result;
	}
	const seg = await getSegment(context.cloudflare.env.DB, segmentId);
	if (!seg) throw jsonError("Segment not found", 404);
	if (!userCanManageSegment(result.permissionUser, seg.rules)) {
		throw jsonError("Forbidden", 403);
	}
	return result;
}

export async function assertCampaignActionAllowed(
	db: D1Database,
	user: PermissionUser,
	segmentId: number | null,
	action: PermissionAction = "create_campaign",
): Promise<void> {
	if (segmentId == null) {
		if (!can(user, action, { ownerId: user.id, campaignSiteWide: true })) {
			throw jsonError("Forbidden", 403);
		}
		return;
	}
	const seg = await getSegment(db, segmentId);
	if (!seg) throw jsonError("Segment not found", 404);
	if (!userCanManageSegment(user, seg.rules)) {
		throw jsonError("Forbidden", 403);
	}
}