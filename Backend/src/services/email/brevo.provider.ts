import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { otpSubject, renderOtpHtml } from "./template";
import type { EmailMessage, EmailProvider, OtpEmail } from "./types";

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

async function send(to: string, subject: string, html: string, kind: string) {
  const response = await fetch(BREVO_ENDPOINT, {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: env.BREVO_SENDER_NAME, email: env.BREVO_SENDER_EMAIL },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
    // The OTP request waits on this send; a stalled provider must not hang sign-in.
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text();
    logger.error("Brevo API rejected email", { kind, status: response.status, body });
    throw new Error(`Brevo API error ${response.status}`);
  }

  // Brevo answers 201 with the id its own logs are searchable by.
  const { messageId } = (await response.json().catch(() => ({}))) as { messageId?: string };
  logger.info("Email dispatched via Brevo", { kind, to, messageId });
}

export const brevoEmailProvider: EmailProvider = {
  name: "brevo",
  async sendOtpEmail({ to, code, expiresInMinutes, purpose }: OtpEmail) {
    await send(to, otpSubject(code), renderOtpHtml(code, expiresInMinutes, purpose), "otp");
  },
  async sendEmail({ to, subject, html, kind }: EmailMessage) {
    await send(to, subject, html, kind);
  },
};
