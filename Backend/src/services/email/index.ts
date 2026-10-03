import { env } from "../../config/env";
import { brevoEmailProvider } from "./brevo.provider";
import { consoleEmailProvider } from "./console.provider";
import { gmailEmailProvider } from "./gmail.provider";
import { resendEmailProvider } from "./resend.provider";
import type { EmailProvider, OtpEmail } from "./types";

const providers: Record<string, EmailProvider> = {
  console: consoleEmailProvider,
  resend: resendEmailProvider,
  brevo: brevoEmailProvider,
  gmail: gmailEmailProvider,
};

export function getEmailProvider(): EmailProvider {
  return providers[env.EMAIL_PROVIDER] ?? consoleEmailProvider;
}

/**
 * Single seam for OTP delivery. Swapping providers is an env change, never a route change.
 */
export async function sendOtpEmail(email: OtpEmail): Promise<void> {
  await getEmailProvider().sendOtpEmail(email);
}

export type { OtpEmail, EmailProvider };
