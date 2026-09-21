import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env";

const BCRYPT_ROUNDS = 10;

export function generateOtpCode(length = env.OTP_LENGTH): string {
  const max = 10 ** length;
  return crypto.randomInt(0, max).toString().padStart(length, "0");
}

export async function hashOtpCode(code: string): Promise<string> {
  return bcrypt.hash(code, BCRYPT_ROUNDS);
}

export async function verifyOtpCode(code: string, codeHash: string): Promise<boolean> {
  return bcrypt.compare(code, codeHash);
}

export function otpExpiryDate(from = new Date()): Date {
  return new Date(from.getTime() + env.OTP_TTL_MINUTES * 60 * 1000);
}
