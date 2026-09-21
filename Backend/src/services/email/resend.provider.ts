import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import type { EmailProvider, OtpEmail } from "./types";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

function renderHtml(code: string, expiresInMinutes: number): string {
  return `<div style="font-family:system-ui,sans-serif;max-width:480px">
  <h2 style="margin:0 0 12px">Your UniConnect verification code</h2>
  <p style="margin:0 0 20px;color:#555">Enter this code in the app to continue.</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:0 0 20px">${code}</p>
  <p style="color:#777;font-size:13px">This code expires in ${expiresInMinutes} minutes. If you did not request it, ignore this email.</p>
</div>`;
}

export const resendEmailProvider: EmailProvider = {
  name: "resend",
  async sendOtpEmail({ to, code, expiresInMinutes }: OtpEmail) {
    if (!env.RESEND_API_KEY) {
      throw new Error("EMAIL_PROVIDER=resend but RESEND_API_KEY is not set");
    }

    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [to],
        subject: `${code} is your UniConnect verification code`,
        html: renderHtml(code, expiresInMinutes),
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error("Resend API rejected OTP email", { status: response.status, body });
      throw new Error(`Resend API error ${response.status}`);
    }

    logger.info("OTP email dispatched via Resend", { to });
  },
};
