/**
 * Mirror of Backend/src/config/admin.ts, used ONLY so the sign-in screen's domain pre-check
 * lets the admin's (non-university) address through. It grants nothing: whether someone is an
 * admin is decided by the server and arrives as `isAdmin` on the user. Keep the two in step.
 */
export const ADMIN_EMAILS: readonly string[] = ['sanskarbhadani.tuff17@gmail.com','sanskarbhadani2004@gmail.com','diksh12rajawat@gmail.com'];

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
