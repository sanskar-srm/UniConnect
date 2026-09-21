import type { PostCategory, UserRole, VerificationStatus } from '../types';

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
