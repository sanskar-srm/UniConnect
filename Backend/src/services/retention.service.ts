import { prisma } from "../db/prisma";
import { logger } from "../lib/logger";
import { notificationCutoff } from "./notification.service";

/**
 * Deletes security records once they have no further use, so the retention periods stated in
 * the Privacy Policy ("Data We Collect & Why") are what actually happens:
 *
 *   otp_codes       24 hours after they were issued (a code lives 10 minutes; a day covers
 *                   the resend cooldown and rate-limit lookups)
 *   refresh_tokens  30 days after the token itself expired (each row stores the IP address
 *                   and device user agent of a sign-in)
 *   notifications   7 days after they were created (the Activity tab shows a week)
 *
 * Idempotent and safe on several instances (plain DELETEs).
 */
export const OTP_RETENTION_HOURS = 24;
export const SESSION_RETENTION_DAYS_AFTER_EXPIRY = 30;

export async function sweepRetention(
  now = new Date(),
): Promise<{ otpCodes: number; sessions: number; notifications: number }> {
  const otpCutoff = new Date(now.getTime() - OTP_RETENTION_HOURS * 3_600_000);
  const sessionCutoff = new Date(now.getTime() - SESSION_RETENTION_DAYS_AFTER_EXPIRY * 86_400_000);

  const otp = await prisma.otpCode.deleteMany({ where: { createdAt: { lt: otpCutoff } } });
  const sessions = await prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: sessionCutoff } } });
  const notifications = await prisma.notification.deleteMany({
    where: { createdAt: { lt: notificationCutoff(now) } },
  });

  if (otp.count > 0 || sessions.count > 0 || notifications.count > 0) {
    logger.info("Retention sweep", {
      otpCodes: otp.count,
      sessions: sessions.count,
      notifications: notifications.count,
    });
  }
  return { otpCodes: otp.count, sessions: sessions.count, notifications: notifications.count };
}

/** Hourly, and once at start-up. Returns a stop function. */
export function startRetentionSweeper(intervalMs = 3_600_000): () => void {
  const tick = () =>
    void sweepRetention().catch((error: unknown) =>
      logger.error("Retention sweep failed", { error: (error as Error).message }),
    );
  const timer = setInterval(tick, intervalMs);
  timer.unref();
  tick();
  return () => clearInterval(timer);
}
