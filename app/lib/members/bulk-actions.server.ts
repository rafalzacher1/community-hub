import { getLatestMarketingConsent } from "../consents.server";
import { adminAddOneMemberToGroup } from "../groups/bulk.server";
import { getGroupById } from "../groups/groups.server";
import {
	isLastActiveGroupAdmin,
	removeGroupMember,
	getGroupMember,
} from "../groups/membership.server";
import { sendMail } from "../mail/send.server";
import { transitionStatus } from "../membership/status.server";
import { utcIso } from "../membership/dates.server";
import type { MembershipRecordStatus } from "../permissions";
import {
	type AdminDirectoryQuery,
	resolveBulkTargetMemberIds,
	searchAdminDirectory,
} from "./admin-directory.server";

export type BulkActionKind =
	| "change_membership_type"
	| "add_to_group"
	| "remove_from_group"
	| "change_membership_status"
	| "send_email";

export type BulkActionPayload =
	| { kind: "change_membership_type"; membershipTypeId: number }
	| { kind: "add_to_group"; groupId: number }
	| { kind: "remove_from_group"; groupId: number }
	| { kind: "change_membership_status"; status: MembershipRecordStatus }
	| {
			kind: "send_email";
			subject: string;
			bodyText: string;
			emailCategory: "transactional" | "marketing";
	  };

export type BulkTargetInput = {
	memberIds?: number[];
	filter?: AdminDirectoryQuery;
};

export type BulkPreviewResult = {
	affectedCount: number;
	skippedCount: number;
	sample: { id: number; email: string; displayName: string }[];
	previewNote?: string;
};

export async function previewBulkAction(
	db: D1Database,
	target: BulkTargetInput,
	payload: BulkActionPayload,
): Promise<BulkPreviewResult> {
	const memberIds = await resolveBulkTargetMemberIds(db, target);
	const sampleRows = await loadMemberSamples(db, memberIds.slice(0, 8));
	let affectedCount = memberIds.length;
	let skippedCount = 0;
	let previewNote: string | undefined;

	if (payload.kind === "send_email" && payload.emailCategory === "marketing") {
		let eligible = 0;
		for (const id of memberIds) {
			const consent = await getLatestMarketingConsent(db, id);
			if (consent?.granted) eligible += 1;
		}
		skippedCount = memberIds.length - eligible;
		affectedCount = eligible;
		previewNote = `${skippedCount} members lack marketing consent and will be skipped`;
	}

	if (payload.kind === "remove_from_group") {
		let removable = 0;
		for (const id of memberIds) {
			const gm = await getGroupMember(db, payload.groupId, id);
			if (!gm || gm.status !== "active") {
				skippedCount += 1;
				continue;
			}
			if (await isLastActiveGroupAdmin(db, payload.groupId, id)) {
				skippedCount += 1;
				continue;
			}
			removable += 1;
		}
		affectedCount = removable;
		previewNote =
			skippedCount > 0
				? `${skippedCount} skipped (not in group or last group admin)`
				: undefined;
	}

	return {
		affectedCount,
		skippedCount,
		sample: sampleRows,
		previewNote,
	};
}

async function loadMemberSamples(db: D1Database, ids: number[]) {
	if (!ids.length) return [];
	const ph = ids.map(() => "?").join(",");
	const res = await db
		.prepare(
			`SELECT id, email, first_name, last_name FROM members WHERE id IN (${ph})`,
		)
		.bind(...ids)
		.all<{
			id: number;
			email: string;
			first_name: string | null;
			last_name: string | null;
		}>();
	return (res.results ?? []).map((r) => ({
		id: Number(r.id),
		email: String(r.email),
		displayName:
			[r.first_name, r.last_name].filter(Boolean).join(" ").trim() || `Member #${r.id}`,
	}));
}

export type BulkExecuteResult = {
	processed: number;
	skipped: number;
	errors: { memberId: number; error: string }[];
};

export async function executeBulkAction(
	db: D1Database,
	target: BulkTargetInput,
	payload: BulkActionPayload,
	confirmedAffectedCount: number,
): Promise<{ ok: true; result: BulkExecuteResult } | { ok: false; error: string }> {
	const preview = await previewBulkAction(db, target, payload);
	if (preview.affectedCount !== confirmedAffectedCount) {
		return {
			ok: false,
			error: `Affected count mismatch: preview ${preview.affectedCount}, confirmed ${confirmedAffectedCount}`,
		};
	}

	const memberIds = await resolveBulkTargetMemberIds(db, target);
	const errors: { memberId: number; error: string }[] = [];
	let processed = 0;
	let skipped = 0;

	for (const memberId of memberIds) {
		const outcome = await executeOne(db, memberId, payload);
		if (outcome === "processed") processed += 1;
		else if (outcome === "skipped") skipped += 1;
		else if (outcome.error) errors.push({ memberId, error: outcome.error });
	}

	return { ok: true, result: { processed, skipped, errors } };
}

type OneOutcome = "processed" | "skipped" | { error: string };

async function executeOne(
	db: D1Database,
	memberId: number,
	payload: BulkActionPayload,
): Promise<OneOutcome> {
	switch (payload.kind) {
		case "change_membership_type": {
			const ms = await db
				.prepare(
					`SELECT id FROM memberships WHERE member_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1`,
				)
				.bind(memberId)
				.first<{ id: number }>();
			if (!ms) return { error: "No membership" };
			const now = utcIso(new Date());
			const res = await db
				.prepare(
					`UPDATE memberships SET type_id = ?, updated_at = ? WHERE id = ? AND ended_at IS NULL`,
				)
				.bind(payload.membershipTypeId, now, ms.id)
				.run();
			return (res.meta.changes ?? 0) > 0 ? "processed" : { error: "Update failed" };
		}
		case "change_membership_status": {
			const ms = await db
				.prepare(
					`SELECT id FROM memberships WHERE member_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1`,
				)
				.bind(memberId)
				.first<{ id: number }>();
			if (!ms) return { error: "No membership" };
			const tr = await transitionStatus(db, {
				membershipId: ms.id,
				toStatus: payload.status,
				reason: "admin.bulk",
			});
			return tr.ok ? "processed" : { error: tr.error ?? "Transition failed" };
		}
		case "add_to_group": {
			const group = await getGroupById(db, payload.groupId);
			if (!group) return { error: "Group not found" };
			const r = await adminAddOneMemberToGroup(db, group, memberId);
			return r.ok ? "processed" : "skipped";
		}
		case "remove_from_group": {
			const r = await removeGroupMember(db, payload.groupId, memberId);
			if (r.ok) return "processed";
			if (r.code === "last_admin") return "skipped";
			return { error: r.error ?? "Remove failed" };
		}
		case "send_email": {
			if (payload.emailCategory === "marketing") {
				const consent = await getLatestMarketingConsent(db, memberId);
				if (!consent?.granted) return "skipped";
			}
			const row = await db
				.prepare(`SELECT email FROM members WHERE id = ?`)
				.bind(memberId)
				.first<{ email: string }>();
			if (!row) return { error: "Member missing" };
			const sent = await sendMail(db, {
				to: String(row.email),
				subject: payload.subject,
				text: payload.bodyText,
				category:
					payload.emailCategory === "marketing" ? "marketing" : "transactional",
			});
			return sent.ok ? "processed" : { error: sent.error };
		}
		default: {
			const _exhaustive: never = payload;
			return { error: String(_exhaustive) };
		}
	}
}

export function parseBulkTargetFromBody(body: Record<string, unknown>): BulkTargetInput {
	const memberIds = Array.isArray(body.memberIds)
		? body.memberIds.map((v) => Number(v)).filter((n) => Number.isInteger(n))
		: undefined;
	const filter = body.filter as AdminDirectoryQuery | undefined;
	return { memberIds, filter };
}

export async function recountTargetForConfirm(
	db: D1Database,
	target: BulkTargetInput,
): Promise<number> {
	if (target.memberIds?.length) return target.memberIds.length;
	const result = await searchAdminDirectory(db, {
		...(target.filter ?? {}),
		page: 1,
		pageSize: 1,
	});
	return result.total;
}