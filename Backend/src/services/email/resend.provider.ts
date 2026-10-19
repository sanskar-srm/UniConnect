import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { otpSubject, renderOtpHtml } from "./template";
import type { EmailMessage, EmailProvider, OtpEmail } from "./types";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

async function send(to: string, subject: string, html: string, kind: string) {
  if (!env.RESEND_API_KEY) {
    throw new Error("EMAIL_PROVIDER=resend but RESEND_API_KEY is not set");
  }

  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html }),
    // The OTP request waits on this send; a stalled provider must not hang sign-in.
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text();
    logger.error("Resend API rejected email", { kind, status: response.status, body });
    throw new Error(`Resend API error ${response.status}`);
  }

  logger.info("Email dispatched via Resend", { kind, to });
}

export const resendEmailProvider: EmailProvider = {
  name: "resend",
  async sendOtpEmail({ to, code, expiresInMinutes, purpose }: OtpEmail) {
    await send(to, otpSubject(code), renderOtpHtml(code, expiresInMinutes, purpose), "otp");
  },
  async sendEmail({ to, subject, html, kind }: EmailMessage) {
    await send(to, subject, html, kind);
  },
};
