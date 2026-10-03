import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { otpSubject, renderOtpHtml } from "./template";
import type { EmailProvider, OtpEmail } from "./types";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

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
        subject: otpSubject(code),
        html: renderOtpHtml(code, expiresInMinutes),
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
