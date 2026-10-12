/** Shared email content, so every provider sends the same message. */

export function otpSubject(code: string): string {
  return `${code} is your UniConnect verification code`;
}

export function renderOtpHtml(code: string, expiresInMinutes: number, purpose: string = "LOGIN"): string {
  const lead =
    purpose === "REAUTH"
      ? "Enter this code in the app to confirm your account deletion request. If you did not start one, ignore this email - nothing happens without the code."
      : "Enter this code in the app to continue.";
  return `<div style="font-family:system-ui,sans-serif;max-width:480px">
  <h2 style="margin:0 0 12px">Your UniConnect verification code</h2>
  <p style="margin:0 0 20px;color:#555">${lead}</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:0 0 20px">${code}</p>
  <p style="color:#777;font-size:13px">This code expires in ${expiresInMinutes} minutes. If you did not request it, ignore this email.</p>
</div>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/** Acknowledgement of an account deletion request, sent right after it is submitted. */
export function deletionRequestedEmail(input: { requestId: string; requestedAt: Date; processingDays: number }) {
  return {
    subject: "We received your UniConnect account deletion request",
    html: `<div style="font-family:system-ui,sans-serif;max-width:520px">
  <h2 style="margin:0 0 12px">Account deletion request received</h2>
  <p style="color:#444">We received a request to delete your UniConnect account on ${escapeHtml(input.requestedAt.toUTCString())}.</p>
  <p style="color:#444">It will be processed within ${input.processingDays} days. Until then your account stays active, and you can cancel the request in the app from Settings &rarr; Delete my account.</p>
  <p style="color:#444">Reference: <code>${escapeHtml(input.requestId)}</code></p>
  <p style="color:#777;font-size:13px">If you did not make this request, open the app and cancel it.</p>
</div>`,
  };
}
