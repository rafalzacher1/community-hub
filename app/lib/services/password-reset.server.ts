import bcrypt from "bcryptjs";
import { BCRYPT_ROUNDS, MIN_PASSWORD_LENGTH } from "../auth.server";
import {
	consumeAuthToken,
	issueAuthToken,
	readTokenPepper,
} from "../auth-tokens.server";
import { getMemberIdByEmail, updateMemberPasswordHash } from "../db.server";
import { sendMail } from "../mail/send.server";

const RESET_TTL_SECONDS = 60 * 60; // 1 hour

const GENERIC_MESSAGE =
	"If an account exists, we've sent reset instructions to that email.";

function buildOrigin(request: Request): string {
	return new URL(request.url).origin;
}

/** Always returns generic success (no account enumeration). */
export async function requestPasswordReset(
	db: D1Database,
	env: unknown,
	request: Request,
	email: string,
): Promise<{ message: string }> {
	const trimmed = email.trim();
	if (!trimmed) return { message: "Email is required." };

	const memberId = await getMemberIdByEmail(db, trimmed);
	if (memberId != null) {
		const pepper = readTokenPepper(env);
		const { raw } = await issueAuthToken(
			db,
			memberId,
			"password_reset",
			RESET_TTL_SECONDS,
			pepper,
		);
		const link = `${buildOrigin(request)}/reset-password/confirm?token=${encodeURIComponent(raw)}`;
		await sendMail(db, {
			to: trimmed,
			subject: "Reset your password",
			category: "password_reset",
			text: `Reset your password using this link (valid for 1 hour, single use):\n\n${link}`,
		});
	}
	return { message: GENERIC_MESSAGE };
}

export type ConfirmResetResult =
	| { ok: true }
	| { ok: false; code: "invalid" | "expired" | "used" | "weak_password" };

export async function confirmPasswordReset(
	db: D1Database,
	env: unknown,
	rawToken: string,
	newPassword: string,
): Promise<ConfirmResetResult> {
	if (newPassword.length < MIN_PASSWORD_LENGTH) {
		return { ok: false, code: "weak_password" };
	}
	const pepper = readTokenPepper(env);
	const consumed = await consumeAuthToken(db, rawToken, "password_reset", pepper);
	if (!consumed.ok) return { ok: false, code: consumed.code };
	const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
	await updateMemberPasswordHash(db, consumed.memberId, hash);
	return { ok: true };
}

export { GENERIC_MESSAGE as passwordResetGenericMessage };