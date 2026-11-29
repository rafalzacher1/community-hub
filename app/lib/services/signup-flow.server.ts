import bcrypt from "bcryptjs";
import { BCRYPT_ROUNDS, MIN_PASSWORD_LENGTH } from "../auth.server";
import {
	consumeAuthToken,
	issueAuthToken,
	readTokenPepper,
} from "../auth-tokens.server";
import {
	createUnverifiedMember,
	getUserByEmail,
	type CreateUserRow,
} from "../db.server";
import { sendMail } from "../mail/send.server";
import {
	createPendingMembershipAfterVerify,
	getPublicMembershipTypeById,
} from "../membership/signup.server";
import { mapDynamicRegistrationBody } from "../membership-registration-fields";
import { getRegistrationFieldsByMembershipId } from "../db.server";

const VERIFY_TTL_SECONDS = 60 * 60 * 48; // 48 hours

export type SignupResult = { ok: true } | { ok: false; error: string };

function buildOrigin(request: Request): string {
	return new URL(request.url).origin;
}

export async function signupWithMembershipType(
	db: D1Database,
	env: unknown,
	request: Request,
	input: {
		email: string;
		password: string;
		firstName: string;
		lastName: string;
		membershipTypeId: number;
		body: Record<string, unknown>;
	},
): Promise<SignupResult> {
	const email = input.email.trim();
	if (!email || !input.password) {
		return { ok: false, error: "Email and password are required." };
	}
	if (input.password.length < MIN_PASSWORD_LENGTH) {
		return {
			ok: false,
			error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
		};
	}
	if (!input.firstName.trim() || !input.lastName.trim()) {
		return { ok: false, error: "First name and last name are required." };
	}
	const type = await getPublicMembershipTypeById(db, input.membershipTypeId);
	if (!type) {
		return { ok: false, error: "Invalid membership type." };
	}
	const existing = await getUserByEmail(db, email);
	if (existing) return { ok: false, error: "A user with this email already exists." };

	const hashedPassword = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
	const defs = await getRegistrationFieldsByMembershipId(db, type.id);
	let row: CreateUserRow = {
		email,
		password: hashedPassword,
		firstName: input.firstName.trim(),
		lastName: input.lastName.trim(),
		membershipId: null,
	};
	if (defs.length > 0) {
		const mapped = mapDynamicRegistrationBody(defs, input.body);
		if (!mapped.ok) return { ok: false, error: mapped.error };
		row = {
			...row,
			...mapped.columns,
			profileExtraJson: JSON.stringify(mapped.profileExtra),
		};
	}

	const { memberId } = await createUnverifiedMember(db, row);
	const pepper = readTokenPepper(env);
	const { raw } = await issueAuthToken(
		db,
		memberId,
		"email_verify",
		VERIFY_TTL_SECONDS,
		pepper,
		{ typeId: type.id },
	);
	const link = `${buildOrigin(request)}/verify-email?token=${encodeURIComponent(raw)}`;
	const sent = await sendMail(db, {
		to: email,
		subject: "Verify your email",
		category: "email_verify",
		text: `Welcome! Verify your email to continue membership signup:\n\n${link}\n\nThis link expires in 48 hours and can only be used once.`,
	});
	if (!sent.ok) {
		return { ok: false, error: "Could not send verification email. Try again later." };
	}
	return { ok: true };
}

export type VerifyEmailResult =
	| { ok: true; autoActivated: boolean }
	| { ok: false; code: "invalid" | "expired" | "used" | "member_missing" | "type_invalid" };

export async function verifyEmailToken(
	db: D1Database,
	env: unknown,
	rawToken: string,
): Promise<VerifyEmailResult> {
	const pepper = readTokenPepper(env);
	const consumed = await consumeAuthToken(db, rawToken, "email_verify", pepper);
	if (!consumed.ok) return { ok: false, code: consumed.code };

	const typeId = consumed.metadata.typeId;
	if (!typeId) return { ok: false, code: "type_invalid" };
	const type = await getPublicMembershipTypeById(db, typeId);
	if (!type) return { ok: false, code: "type_invalid" };

	const now = new Date().toISOString();
	const updated = await db
		.prepare(
			`UPDATE members SET email_verified_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL AND email_verified_at IS NULL`,
		)
		.bind(now, now, consumed.memberId)
		.run();
	if ((updated.meta.changes ?? 0) === 0) {
		const row = await db
			.prepare(`SELECT email_verified_at FROM members WHERE id = ?`)
			.bind(consumed.memberId)
			.first<{ email_verified_at: string | null }>();
		if (!row?.email_verified_at) return { ok: false, code: "member_missing" };
	}

	const existingMs = await db
		.prepare(
			`SELECT id FROM memberships WHERE member_id = ? AND ended_at IS NULL LIMIT 1`,
		)
		.bind(consumed.memberId)
		.first<{ id: number }>();
	if (!existingMs) {
		const created = await createPendingMembershipAfterVerify(
			db,
			consumed.memberId,
			type.id,
			type.requiresApproval,
		);
		return { ok: true, autoActivated: created.status === "active" };
	}
	return { ok: true, autoActivated: false };
}