/**
 * Send email via Resend HTTP API. Use RESEND_API_KEY in env.
 */

const SUBSCRIPTION_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Subscription Confirmation</title>
  </head>
  <body>
    <h1>Thank you for subscribing!</h1>
    <p>We're excited to have you on board. You'll now receive the latest updates
      and news.</p>
    <p>If you have any questions, feel free to reply to this email.</p>
  </body>
</html>`;

export async function sendSubscriptionConfirmation(
  apiKey: string | undefined,
  to: string,
  from: string = "noreply@example.com"
): Promise<{ ok: boolean; error?: string }> {
  if (!apiKey) {
    return { ok: false, error: "Email not configured (RESEND_API_KEY)" };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Subscription Confirmation",
      html: SUBSCRIPTION_HTML,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    return { ok: false, error: body || res.statusText };
  }
  return { ok: true };
}
