import { MINIMUM_AGE_YEARS } from '../content/legal/entity';
import type { FacultyDesignation, Gender, NamePrefix, ProfileRole } from '../types';
import type { FieldIssue } from './formErrors';

/**
 * One set of rules for Student registration, Faculty registration and Edit Profile. They
 * mirror the server (Backend/src/services/profile.service.ts and schemas/profile.schema.ts);
 * the server re-checks all of them, this just lets the form say what is wrong before a round
 * trip.
 *
 *   Student: name, date of birth, department, branch (when the department has branches), gender
 *   Faculty: name, prefix, department, designation, gender (date of birth optional)
 *   Both: an optional bio of up to BIO_MAX_LENGTH characters, and an optional picture
 *
 * `FIELD_LABELS` is what the member sees above each field, so a form-level warning can name
 * exactly which ones still need attention (lib/formErrors.ts).
 */

/** UniConnect is 18+ (content/legal/entity.ts, Backend/src/config/legal.ts). */
export const MIN_PROFILE_AGE_YEARS = MINIMUM_AGE_YEARS;
export const EARLIEST_BIRTH_YEAR = 1900;
/** Same limit as the server (and the database CHECK). */
export const BIO_MAX_LENGTH = 200;

export interface ProfileFormValues {
  fullName: string;
  /** YYYY-MM-DD, or '' when not chosen. Required for students, optional for faculty. */
  dateOfBirth: string;
  /** Optional; '' means none. */
  bio: string;
  departmentId: string | null;
  /** Students only; cleared whenever the department changes. */
  branchId: string | null;
  /** Faculty only. */
  namePrefix: NamePrefix | null;
  designation: FacultyDesignation | null;
  gender: Gender | null;
}

export interface ProfileRuleOptions {
  /** The account's role, as the server set it from the verified email domain. */
  role: ProfileRole;
  requireDepartment: boolean;
  /** Whether the chosen department has branches (Engineering does, the others do not). */
  departmentHasBranches: boolean;
}

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

export function toDateOnly(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The most recent date of birth allowed today. */
export function latestBirthDate(): Date {
  const date = new Date();
  date.setFullYear(date.getFullYear() - MIN_PROFILE_AGE_YEARS);
  return date;
}

function validateDateOfBirth(value: string, required: boolean): string | undefined {
  if (!value) return required ? 'Add your date of birth' : undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Choose your date of birth';

  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return 'That date does not exist';
  }
  if (year < EARLIEST_BIRTH_YEAR) return 'Date of birth is too far in the past';
  if (value > toDateOnly(latestBirthDate())) return `You must be at least ${MIN_PROFILE_AGE_YEARS} years old`;
  return undefined;
}

export function validateProfile(values: ProfileFormValues, rules: ProfileRuleOptions): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  const name = values.fullName.trim();

  if (name.length < 2) errors.fullName = 'Enter your full name';
  else if (name.length > 120) errors.fullName = 'Name is too long';

  // Students must give a date of birth (since 6 Oct 2026); faculty may leave it out.
  const dob = validateDateOfBirth(values.dateOfBirth, rules.role === 'STUDENT');
  if (dob) errors.dateOfBirth = dob;

  if (values.bio.trim().length > BIO_MAX_LENGTH) errors.bio = `Keep your bio under ${BIO_MAX_LENGTH} characters`;

  if (rules.requireDepartment && !values.departmentId) errors.departmentId = 'Choose your department';

  if (rules.role === 'FACULTY') {
    if (!values.namePrefix) errors.namePrefix = 'Choose your prefix';
    if (!values.designation) errors.designation = 'Choose your designation';
  } else if (rules.departmentHasBranches && !values.branchId) {
    errors.branchId = 'Choose your branch';
  }

  if (!values.gender) errors.gender = 'Choose an option';
  // A profile picture is deliberately not checked: it is optional since 18 Oct 2026, with two
  // built-in avatars and the initials behind them. See ProfileForm's picture card.
  return errors;
}

export function hasErrors(errors: ProfileFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** The on-screen label of every field this file can report on. */
export const FIELD_LABELS: Record<keyof ProfileFormValues, string> = {
  fullName: 'Name',
  dateOfBirth: 'Date of birth',
  bio: 'Bio',
  departmentId: 'Department',
  branchId: 'Branch',
  namePrefix: 'Prefix',
  designation: 'Designation',
  gender: 'Gender',
};

/** Field order on the form, so the warning reads top to bottom like the screen does. */
const FIELD_ORDER: (keyof ProfileFormValues)[] = [
  'fullName',
  'namePrefix',
  'departmentId',
  'branchId',
  'designation',
  'gender',
  'dateOfBirth',
  'bio',
];

/** Label + message for each field with a problem, in the order they appear on the form. */
export function describeIssues(errors: ProfileFieldErrors): FieldIssue[] {
  return FIELD_ORDER.filter((key) => errors[key]).map((key) => ({
    label: FIELD_LABELS[key],
    message: errors[key]!,
  }));
}

/**
 * The same errors, but read off a rejected save. The API answers a refused body with
 * `details: [{ field, message }]` (Backend/src/middleware/validate.ts), and its field names are
 * this form's field names, so a server-side refusal can be shown against the right fields
 * instead of as one opaque sentence. Anything the form has no field for is ignored - the
 * caller falls back to the API's own message then.
 */
export function fieldErrorsFromApi(details: unknown): ProfileFieldErrors {
  if (!Array.isArray(details)) return {};
  const errors: ProfileFieldErrors = {};

  for (const entry of details) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { field, message } = entry as { field?: unknown; message?: unknown };
    if (typeof field !== 'string' || typeof message !== 'string') continue;
    // "body.gender" from a nested path, "gender" from a flat one.
    const key = field.split('.').pop() as keyof ProfileFormValues;
    if (key in FIELD_LABELS && !errors[key]) errors[key] = message;
  }
  return errors;
}
