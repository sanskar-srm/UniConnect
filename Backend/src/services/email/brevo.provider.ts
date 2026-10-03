import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { otpSubject, renderOtpHtml } from "./template";
import type { EmailProvider, OtpEmail } from "./types";

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

export const brevoEmailProvider: EmailProvider = {
  name: "brevo",
  async sendOtpEmail({ to, code, expiresInMinutes }: OtpEmail) {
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
        subject: otpSubject(code),
        htmlContent: renderOtpHtml(code, expiresInMinutes),
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error("Brevo API rejected OTP email", { status: response.status, body });
      throw new Error(`Brevo API error ${response.status}`);
    }

    // Brevo answers 201 with the id its own logs are searchable by.
    const { messageId } = (await response.json().catch(() => ({}))) as { messageId?: string };
    logger.info("OTP email dispatched via Brevo", { to, messageId });
  },
};
