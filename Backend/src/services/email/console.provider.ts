import { logger } from "../../lib/logger";
import type { EmailMessage, EmailProvider, OtpEmail } from "./types";

export const consoleEmailProvider: EmailProvider = {
  name: "console",
  async sendOtpEmail({ to, code, purpose, expiresInMinutes }: OtpEmail) {
    const banner = [
      "",
      "============================================================",
      `  UniConnect OTP (${purpose})`,
      `  to      : ${to}`,
      `  code    : ${code}`,
      `  expires : ${expiresInMinutes} minute(s)`,
      "============================================================",
      "",
    ].join("\n");
    console.log(banner);
    logger.info("OTP email dispatched via console provider", { to, purpose });
  },
  async sendEmail({ to, subject, kind }: EmailMessage) {
    logger.info("Email dispatched via console provider", { kind, to, subject });
  },
};
