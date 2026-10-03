/** Shared OTP email content, so every provider sends the same message. */

export function otpSubject(code: string): string {
  return `${code} is your UniConnect verification code`;
}

export function renderOtpHtml(code: string, expiresInMinutes: number): string {
  return `<div style="font-family:system-ui,sans-serif;max-width:480px">
  <h2 style="margin:0 0 12px">Your UniConnect verification code</h2>
  <p style="margin:0 0 20px;color:#555">Enter this code in the app to continue.</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:0 0 20px">${code}</p>
  <p style="color:#777;font-size:13px">This code expires in ${expiresInMinutes} minutes. If you did not request it, ignore this email.</p>
</div>`;
}
