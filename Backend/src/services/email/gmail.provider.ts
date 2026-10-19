import { OAuth2Client } from "google-auth-library";
import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { otpSubject, renderOtpHtml } from "./template";
import type { EmailMessage, EmailProvider, OtpEmail } from "./types";

/**
 * Sends through the Gmail API over HTTPS rather than SMTP: Railway blocks outbound SMTP
 * ports on its Free/Hobby plans, while port 443 is always open.
 */
const GMAIL_SEND_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

let client: OAuth2Client | null = null;

/** One client for the process: it caches the access token and refreshes it when it expires. */
function oauthClient(): OAuth2Client {
  if (!client) {
    client = new OAuth2Client({
      clientId: env.GMAIL_CLIENT_ID,
      clientSecret: env.GMAIL_CLIENT_SECRET,
    });
    client.setCredentials({ refresh_token: env.GMAIL_REFRESH_TOKEN });
  }
  return client;
}

/** RFC 2047 encoded-word, so a non-ASCII sender name or subject survives the headers. */
function encodeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function buildRawMessage(to: string, subject: string, html: string): string {
  const message = [
    `From: ${encodeHeader(env.GMAIL_FROM_NAME)} <${env.GMAIL_SENDER}>`,
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(html, "utf8").toString("base64"),
  ].join("\r\n");
  return Buffer.from(message, "utf8").toString("base64url");
}

async function send(to: string, subject: string, html: string, kind: string) {
  const { token } = await oauthClient().getAccessToken();
  if (!token) throw new Error("Gmail API: could not obtain an access token");

  const response = await fetch(GMAIL_SEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw: buildRawMessage(to, subject, html) }),
    // The OTP request waits on this send; a stalled provider must not hang sign-in.
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text();
    logger.error("Gmail API rejected email", { kind, status: response.status, body });
    throw new Error(`Gmail API error ${response.status}`);
  }

  logger.info("Email dispatched via Gmail", { kind, to });
}

export const gmailEmailProvider: EmailProvider = {
  name: "gmail",
  async sendOtpEmail({ to, code, expiresInMinutes, purpose }: OtpEmail) {
    await send(to, otpSubject(code), renderOtpHtml(code, expiresInMinutes, purpose), "otp");
  },
  async sendEmail({ to, subject, html, kind }: EmailMessage) {
    await send(to, subject, html, kind);
  },
};
