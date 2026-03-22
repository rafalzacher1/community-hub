/**
 * Subscribe business logic: validate email, create subscriber, optional email.
 * Uses db.server + email.server; no HTTP.
 */

import { getSubscriberByEmail, createSubscriber } from "../db.server";
import { sendSubscriptionConfirmation } from "../email.server";

export type SubscribeResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

export async function subscribe(
  db: D1Database,
  email: string,
  options?: { resendApiKey?: string }
): Promise<SubscribeResult> {
  const trimmed = email.trim();
  if (!trimmed) {
    return { ok: false, error: "Email is required." };
  }

  const existing = await getSubscriberByEmail(db, trimmed);
  if (existing) {
    return { ok: false, error: "This email is already subscribed." };
  }

  await createSubscriber(db, trimmed);

  const resendKey = options?.resendApiKey;
  const sent = resendKey
    ? await sendSubscriptionConfirmation(resendKey, trimmed)
    : { ok: false };

  const message = sent.ok
    ? "Subscription successful! Confirmation email sent."
    : "Subscription successful.";
  return { ok: true, message };
}
