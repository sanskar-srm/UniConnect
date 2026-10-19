/**
 * Form warnings that say *what* is wrong, not just *that* something is (18 Oct 2026).
 *
 * Members reported being stuck on registration: the banner said details were missing, the
 * field errors were further up or down the scroll, and the form looked finished. So every
 * form-level warning in the app now names the fields it is talking about, in the order they
 * appear on screen, while each field keeps its own message underneath it.
 *
 * Use `fieldIssuesMessage` where fields have labels and inline errors (the profile form), and
 * `missingMessage` where a screen only knows what is still needed (a group's name and members).
 */

/** "Name", "Name and Gender", "Name, Gender and Department". */
export function listPhrase(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0]!;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]!}`;
}

export interface FieldIssue {
  /** The field's on-screen label, so the member can find it. */
  label: string;
  /** The same message shown under the field. */
  message: string;
}

/**
 * The banner above a submit button. One problem is quoted in full - there is nothing to
 * scroll for. Several are named by label, and each field's own message says why.
 */
export function fieldIssuesMessage(issues: FieldIssue[]): string | null {
  if (issues.length === 0) return null;
  const only = issues[0]!;
  if (issues.length === 1) return `${only.label}: ${only.message}`;
  return `${issues.length} details need your attention: ${listPhrase(issues.map((issue) => issue.label))}.`;
}

/** The same idea for a screen with no per-field errors: "Still needed: a group name and 2 more people." */
export function missingMessage(missing: string[]): string | null {
  if (missing.length === 0) return null;
  return `Still needed: ${listPhrase(missing)}.`;
}
