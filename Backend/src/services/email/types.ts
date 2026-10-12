export interface OtpEmail {
  to: string;
  code: string;
  purpose: "SIGNUP" | "LOGIN" | "REAUTH";
  expiresInMinutes: number;
}

/** Any other transactional email (account deletion acknowledgements). */
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  /** Short label for logs, e.g. "deletion-request". */
  kind: string;
}

export interface EmailProvider {
  readonly name: string;
  sendOtpEmail(email: OtpEmail): Promise<void>;
  sendEmail(message: EmailMessage): Promise<void>;
}
