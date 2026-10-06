import type {
  AnnouncementAudience,
  FacultyDesignation,
  Gender,
  ImageAspect,
  MeetupCategory,
  NamePrefix,
  PostCategory,
  PostSection,
  PostType,
  TeamPurpose,
  UserRole,
  VerificationStatus,
} from '../types';

/** The API sends ISO timestamps; the feed shows relative time. */
export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';

  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));

  if (seconds < 45) return 'just now';
  if (seconds < 90) return '1m ago';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;

  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const CATEGORY_LABELS: Record<PostCategory, string> = {
  DSA: 'DSA',
  WEBDEV: 'Web Dev',
  APPDEV: 'App Dev',
  AIML: 'AI / ML',
  CYBERSECURITY: 'Cybersecurity',
  CLOUD: 'Cloud',
  RESEARCH: 'Research',
  PLACEMENTS: 'Placements',
  HACKATHONS: 'Hackathons',
  PROJECTS: 'Projects',
  ACADEMICS: 'Academics',
  EVENTS: 'Events',
  GENERAL: 'General',
};

export function categoryLabel(category: PostCategory): string {
  return CATEGORY_LABELS[category] ?? category;
}

const CATEGORY_COLORS: Record<PostCategory, string> = {
  DSA: '#4E372A',
  WEBDEV: '#2C4E6B',
  APPDEV: '#2C6B5A',
  AIML: '#6E390A',
  CYBERSECURITY: '#7A2E2E',
  CLOUD: '#3A5A8C',
  RESEARCH: '#5A3A7A',
  PLACEMENTS: '#2E6B3A',
  HACKATHONS: '#B5651D',
  PROJECTS: '#8C5A2B',
  ACADEMICS: '#4A4A6A',
  EVENTS: '#A34A78',
  GENERAL: '#5E4B40',
};

export function categoryColor(category: PostCategory): string {
  return CATEGORY_COLORS[category] ?? '#5E4B40';
}

export function roleLabel(role: UserRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

/**
 * The single rule behind the Faculty badge and the blue avatar ring. It reads the role the
 * server sent - there is no separate "show badge" flag anywhere, so the two cannot disagree.
 */
export function isFaculty(role: UserRole | null | undefined): boolean {
  return role === 'FACULTY';
}

const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
  NON_BINARY: 'Non-binary',
  PREFER_NOT_TO_SAY: 'Prefer not to say',
};

export const GENDER_OPTIONS = Object.keys(GENDER_LABELS) as Gender[];

export function genderLabel(gender: Gender): string {
  return GENDER_LABELS[gender] ?? gender;
}

const NAME_PREFIX_LABELS: Record<NamePrefix, string> = {
  MR: 'Mr',
  MS: 'Ms',
  DR: 'Dr',
  PROF: 'Prof',
};

export const NAME_PREFIX_OPTIONS = Object.keys(NAME_PREFIX_LABELS) as NamePrefix[];

export function namePrefixLabel(prefix: NamePrefix): string {
  return NAME_PREFIX_LABELS[prefix] ?? prefix;
}

const DESIGNATION_LABELS: Record<FacultyDesignation, string> = {
  ASSISTANT_PROFESSOR: 'Assistant Prof',
  ASSOCIATE_PROFESSOR: 'Associate Prof',
  HOD: 'HOD',
  DEAN: 'Dean',
};

export const DESIGNATION_OPTIONS = Object.keys(DESIGNATION_LABELS) as FacultyDesignation[];

export function designationLabel(designation: FacultyDesignation): string {
  return DESIGNATION_LABELS[designation] ?? designation;
}

/** "Dr. Ritu Dagar" for faculty with a prefix; the plain name for everyone else. */
export function displayName(person: { fullName: string; namePrefix?: NamePrefix | null }): string {
  return person.namePrefix ? `${namePrefixLabel(person.namePrefix)}. ${person.fullName}` : person.fullName;
}

const POST_TYPE_LABELS: Record<PostType, string> = {
  POST: 'Posts',
  POLL: 'Polls',
  QUIZ: 'MCQ Quizzes',
  ANNOUNCEMENT: 'Announcements',
  IMAGE: 'Photos',
  MEETUP: 'Meetups',
  CONFESSION: 'Confessions',
  TEAM: 'Teammate calls',
  HACKATHON: 'Hackathon teams',
};

/** Plural label, as used by the feed filter. Unknown future types fall back to their code. */
export function postTypeLabel(type: PostType): string {
  return POST_TYPE_LABELS[type] ?? type;
}

export function audienceLabel(audience: AnnouncementAudience, departmentName?: string | null): string {
  return audience === 'ALL' ? 'Everyone' : `${departmentName ?? 'Department'} students`;
}

/** "2004-05-17" -> "17 May 2004", without a timezone shifting the day. */
export function formatDateOnly(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function isVerified(status: VerificationStatus): boolean {
  return status === 'VERIFIED_STUDENT' || status === 'VERIFIED_FACULTY';
}

export function verificationLabel(status: VerificationStatus): string {
  switch (status) {
    case 'VERIFIED_STUDENT':
      return 'Verified student';
    case 'VERIFIED_FACULTY':
      return 'Verified faculty';
    case 'PENDING_MANUAL_VERIFICATION':
      return 'Pending manual verification';
    case 'PENDING_OTP':
      return 'Email not verified';
    case 'REJECTED':
      return 'Verification rejected';
    default:
      return status;
  }
}

/** Avatars are optional on the API, so the UI falls back to initials rather than a stock photo. */
export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Inbox timestamps: a time today, "Yesterday", a weekday this week, else a short date. */
export function chatListTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  if (isSameDay(date, now)) return messageTime(iso);

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Yesterday';

  const sixDaysAgo = new Date(now);
  sixDaysAgo.setDate(now.getDate() - 6);
  if (date > sixDaysAgo) return date.toLocaleDateString(undefined, { weekday: 'short' });

  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** The clock time printed under a chat bubble. */
export function messageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** Day separators inside a conversation. */
export function messageDayLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (isSameDay(date, now)) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

export function isSameCalendarDay(a: string, b: string): boolean {
  return isSameDay(new Date(a), new Date(b));
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

const MEETUP_CATEGORY_LABELS: Record<MeetupCategory, string> = {
  SPORTS: 'Sports',
  STUDY: 'Study',
  FOOD: 'Food',
  GAMING: 'Gaming',
  TRIP: 'Trip',
  OTHER: 'Other',
};

export const MEETUP_CATEGORY_OPTIONS = Object.keys(MEETUP_CATEGORY_LABELS) as MeetupCategory[];

export function meetupCategoryLabel(category: MeetupCategory): string {
  return MEETUP_CATEGORY_LABELS[category] ?? category;
}

export function sectionLabel(section: PostSection): string {
  return section === 'UNILEARN' ? 'UniLearn' : 'UniLife';
}

/** "Sat, 4 Oct, 7:30 am" - a meetup time or deadline, in the device's locale. */
export function formatEventTime(iso: string, withTime = true): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

/** width / height of each allowed photo shape. */
export const ASPECT_RATIO: Record<ImageAspect, number> = { '1:1': 1, '4:5': 0.8 };

/**
 * A Cloudinary delivery URL resized for the screen: `f_auto,q_auto` picks the format and
 * quality per device, `w_` fetches only the pixels needed. Other URLs are returned as-is.
 */
export function cloudinaryImageUrl(url: string, widthPx: number): string {
  const marker = '/image/upload/';
  const at = url.indexOf(marker);
  if (at === -1 || !url.includes('res.cloudinary.com')) return url;
  const width = Math.min(1080, Math.max(200, Math.ceil(widthPx / 100) * 100));
  return `${url.slice(0, at + marker.length)}f_auto,q_auto,c_limit,w_${width}/${url.slice(at + marker.length)}`;
}

/** "68 Connections", "1 Connection", "100+ Connections" - the server never sends past 100. */
export function connectionCountLabel(count: { count: number; capped: boolean }): string {
  if (count.capped) return '100+ Connections';
  return `${count.count} ${count.count === 1 ? 'Connection' : 'Connections'}`;
}

/** "in 45m", "in 3h", "in 2d" - how far away a future time is; "now" once it has passed. */
export function timeUntil(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms) || ms <= 0) return 'now';
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `in ${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `in ${hours}h`;
  return `in ${Math.round(hours / 24)}d`;
}

/** "7:30 pm" today, otherwise "Sat, 4 Oct, 7:30 pm". */
export function clockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : formatEventTime(iso);
}

const TEAM_PURPOSE_LABELS: Record<TeamPurpose, string> = {
  RESEARCH: 'Research',
  GROUP_PROJECT: 'Group Project',
  HACKATHON: 'Hackathon',
  COMPETITION: 'Competition',
  STARTUP: 'Startup',
  OTHER: 'Other',
};

export const TEAM_PURPOSE_OPTIONS = Object.keys(TEAM_PURPOSE_LABELS) as TeamPurpose[];

export function teamPurposeLabel(purpose: TeamPurpose, other?: string | null): string {
  return purpose === 'OTHER' && other ? other : TEAM_PURPOSE_LABELS[purpose];
}

/** The feed topic a team post is filed under, from what the teammate is for. */
export const TEAM_PURPOSE_CATEGORY: Record<TeamPurpose, PostCategory> = {
  RESEARCH: 'RESEARCH',
  GROUP_PROJECT: 'PROJECTS',
  HACKATHON: 'HACKATHONS',
  COMPETITION: 'EVENTS',
  STARTUP: 'PROJECTS',
  OTHER: 'GENERAL',
};
