/**
 * Platform administrators. Hardcoded on purpose (owner's decision): there is no admin table,
 * no admin flag in the database and no endpoint that grants the role, so it cannot be given
 * away or escalated at runtime - changing it means changing this file and redeploying.
 *
 * An admin address may sign in even though it is not on a university domain (see
 * resolveVerification), is shown with the Admin badge, and may remove any post.
 */
export const ADMIN_EMAILS: readonly string[] = ["sanskarbhadani.tuff17@gmail.com","sanskarbhadani2004@gmail.com","diksh12rajawat@gmail.com"];

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
