import { LEGAL_ENTITY } from './entity';
import type { DataItem } from './types';

/**
 * Every piece of personal data UniConnect handles, derived from an audit of the code
 * (Backend/prisma/schema.prisma, the API services, and the app's storage, permissions and SDKs).
 * The "Data We Collect & Why" screen renders this list, and the Privacy Policy summarises it,
 * so the two can never disagree. When a feature starts collecting something new, add it here
 * (and re-check LEGAL_AUDIT.md).
 *
 * What the app does NOT collect: precise or coarse location, contacts, camera or microphone
 * input, advertising identifiers, analytics or crash-reporting events, payment data, browsing
 * history, or anything from other apps.
 */

const { dataHostingRegion: REGION, logRetention: LOGS } = LEGAL_ENTITY;

const UNTIL_DELETION = 'Until your account is deleted.';

export interface DataGroup {
  id: string;
  title: string;
  items: DataItem[];
}

export const DATA_INVENTORY: DataGroup[] = [
  {
    id: 'account',
    title: 'Account and sign-in',
    items: [
      {
        name: 'University email address',
        purpose: 'Sign-in, verification and service emails.',
        sharedWith: 'Not shown to members. Sent to Brevo to deliver emails.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
      },
      {
        name: 'Role, university and verification status',
        purpose: 'Your feed and what you can post.',
        sharedWith: 'Role and university are visible to members.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
      },
      {
        name: 'Sign-in codes',
        purpose: 'Confirming you control your email. Stored as a hash.',
        sharedWith: 'Delivered to you through Brevo.',
        retention: 'Deleted after 24 hours.',
        requirement: 'Required',
      },
      {
        name: 'Session records (IP address, device, sign-in time)',
        purpose: 'Keeping you signed in and your account secure.',
        sharedWith: 'Not shared.',
        retention: 'Deleted 30 days after the session expires.',
        requirement: 'Required',
      },
      {
        name: 'Google account identifier, name and picture',
        purpose: 'Signing in with Google.',
        sharedWith: 'Google confirms your identity.',
        retention: UNTIL_DELETION,
        requirement: 'Optional',
      },
      {
        name: 'Consent record',
        purpose: 'Proof of the terms you accepted and your age confirmation.',
        sharedWith: 'Not shared.',
        retention: 'Up to 180 days after your account is deleted.',
        requirement: 'Required',
      },
    ],
  },
  {
    id: 'profile',
    title: 'Your profile',
    items: [
      {
        name: 'Full name',
        purpose: 'Identifying you on posts, comments and chats.',
        sharedWith: 'Visible to members.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
      },
      {
        name: 'Profile photo',
        purpose: 'Your avatar.',
        sharedWith: 'Visible to members. Hosted by Cloudinary.',
        retention: 'Until replaced or your account is deleted.',
        requirement: 'Conditional',
      },
      {
        name: 'Department, branch, title and designation',
        purpose: 'Your academic affiliation and department announcements.',
        sharedWith: 'Visible to members.',
        retention: UNTIL_DELETION,
        requirement: 'Conditional',
      },
      {
        name: 'Date of birth',
        purpose: 'Confirming you are 18 or older.',
        sharedWith: 'Never shown.',
        retention: UNTIL_DELETION,
        requirement: 'Conditional',
      },
      {
        name: 'Gender',
        purpose: 'Private profile record. "Prefer not to say" is available.',
        sharedWith: 'Never shown.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
      },
      {
        name: 'Bio',
        purpose: 'A short description on your profile.',
        sharedWith: 'Visible to members.',
        retention: 'Until cleared or your account is deleted.',
        requirement: 'Optional',
      },
    ],
  },
  {
    id: 'content',
    title: 'What you post and do',
    items: [
      {
        name: 'Posts and photos',
        purpose: 'Showing your posts in your university feeds.',
        sharedWith: 'Members of your university. Photos hosted by Cloudinary.',
        retention: 'Until deleted or expired.',
        requirement: 'Optional',
      },
      {
        name: 'Anonymous confessions',
        purpose: 'Posting without your name. Authorship is stored for moderation and legal requests.',
        sharedWith: 'Content visible to members; author never shown.',
        retention: 'As for posts.',
        requirement: 'Optional',
      },
      {
        name: 'Comments, likes, up-ranks, votes, answers and join requests',
        purpose: 'Discussion, feed ranking, results and teams.',
        sharedWith: 'Relevant members; votes shown as totals.',
        retention: 'Until removed or your account is deleted.',
        requirement: 'Optional',
      },
      {
        name: 'Connections',
        purpose: 'Connecting with members.',
        sharedWith: 'The other member; counts and mutuals are visible.',
        retention: 'Until removed. Declined requests are kept for 72 hours.',
        requirement: 'Optional',
      },
      {
        name: 'Messages and group chats',
        purpose: 'Private conversations. Encrypted in transit, not end-to-end.',
        sharedWith: 'Conversation members only.',
        retention: 'Until deleted or your account is deleted.',
        requirement: 'Optional',
      },
      {
        name: 'Activity notifications',
        purpose: 'The Activity tab and unread markers.',
        sharedWith: 'Not shared.',
        retention: 'Deleted after 7 days.',
        requirement: 'Required',
      },
      {
        name: 'People searches',
        purpose: 'Finding members by name. Not stored by the app.',
        sharedWith: 'Not shared.',
        retention: `Server logs only, ${LOGS}.`,
        requirement: 'Optional',
      },
    ],
  },
  {
    id: 'device',
    title: 'Device and technical data',
    items: [
      {
        name: 'Push token, platform and app version',
        purpose: 'Delivering notifications, if you allow them.',
        sharedWith: 'Expo, Google (Android) or Apple (iOS).',
        retention: 'Until you sign out, turn notifications off or delete your account.',
        requirement: 'Optional',
      },
      {
        name: 'Notification preferences',
        purpose: 'Which notifications you receive.',
        sharedWith: 'Not shared.',
        retention: UNTIL_DELETION,
        requirement: 'Optional',
      },
      {
        name: 'On-device preferences and image cache',
        purpose: 'Theme, last tab and faster loading.',
        sharedWith: 'Stays on your device.',
        retention: 'Until you sign out or uninstall.',
        requirement: 'Optional',
      },
      {
        name: 'Server request logs',
        purpose: 'Operating and securing the service.',
        sharedWith: 'Our hosting provider.',
        retention: LOGS,
        requirement: 'Required',
      },
      {
        name: 'Photo library access',
        purpose: 'Only the photo you pick is read.',
        sharedWith: 'See "Profile photo" and "Posts and photos".',
        retention: 'As for the uploaded photo.',
        requirement: 'Optional',
      },
    ],
  },
  {
    id: 'requests',
    title: 'Requests you make to us',
    items: [
      {
        name: 'Account deletion request',
        purpose: 'Processing and recording your request.',
        sharedWith: 'Not shared. Confirmation emailed through Brevo.',
        retention: 'Kept after deletion as a record.',
        requirement: 'Optional',
      },
    ],
  },
];

/** Service providers that process personal data on our behalf. */
export const SERVICE_PROVIDERS: { name: string; role: string; location: string }[] = [
  { name: 'Railway', role: 'API, database and logs', location: REGION },
  { name: 'Cloudinary', role: 'Photo storage', location: 'United States' },
  { name: 'Brevo', role: 'Email delivery', location: 'European Union' },
  { name: 'Expo', role: 'Push notification relay', location: 'United States' },
  { name: 'Google Firebase Cloud Messaging', role: 'Android notifications', location: 'Global' },
  { name: 'Apple Push Notification service', role: 'iOS notifications', location: 'Global' },
  { name: 'Google Sign-In', role: 'Optional sign-in', location: 'Global' },
];
