export interface OtpEmail {
  to: string;
  code: string;
  purpose: "SIGNUP" | "LOGIN";
  expiresInMinutes: number;
}

export interface EmailProvider {
  readonly name: string;
  sendOtpEmail(email: OtpEmail): Promise<void>;
}
