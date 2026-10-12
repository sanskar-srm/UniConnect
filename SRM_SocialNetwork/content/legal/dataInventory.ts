import { DELETION_PROCESSING_DAYS, LEGAL_ENTITY } from './entity';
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

const OUR_SERVERS = `Our database and API servers (hosting provider Railway, region ${REGION})`;
const UNTIL_DELETION = `While your account exists; erased when your account deletion request is completed (within ${DELETION_PROCESSING_DAYS} days of the request), except where the law requires us to keep it longer (see "Data kept after deletion")`;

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
        category: 'Contact info / account identifier',
        purpose: 'Creating your account, sending sign-in codes, confirming you belong to a university, and service emails (e.g. confirming a deletion request).',
        why: 'UniConnect is only for verified university members; your university email is how we verify that and how you sign in (there are no passwords).',
        storage: OUR_SERVERS,
        sharedWith: 'Never shown to other members. Sent to our email provider (Brevo) to deliver codes and service emails.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
      },
      {
        name: 'Role, university and verification status',
        category: 'Account info',
        purpose: 'Deciding whether you are a student or faculty member and which university feed you see.',
        why: 'Derived from your email domain; it controls what you can post (e.g. only faculty can make announcements).',
        storage: OUR_SERVERS,
        sharedWith: 'Your role (Student / Faculty) and university are visible to other members.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
      },
      {
        name: 'One-time sign-in codes',
        category: 'Security credential',
        purpose: 'Proving you control your email when you sign in or confirm an account deletion request.',
        why: 'Replaces passwords.',
        storage: `${OUR_SERVERS}. Stored only as a one-way hash, never in readable form.`,
        sharedWith: 'The code itself is sent to you through our email provider (Brevo).',
        retention: 'Valid for 10 minutes; the record is deleted automatically after 24 hours.',
        requirement: 'Required',
      },
      {
        name: 'Session records (IP address, device user-agent, sign-in time)',
        category: 'Device / technical identifiers',
        purpose: 'Keeping you signed in, detecting stolen sessions, and signing you out everywhere when needed.',
        why: 'Security of your account.',
        storage: `${OUR_SERVERS}. Session tokens are stored as one-way hashes. On your phone, tokens are kept in the device's secure storage (iOS Keychain / Android Keystore); in the web version, in the browser's local storage.`,
        sharedWith: 'Not shared.',
        retention: 'Deleted automatically 30 days after the session expires (sessions last up to 30 days).',
        requirement: 'Required',
      },
      {
        name: 'Google account identifier, name and picture',
        category: 'Account identifier',
        purpose: 'Signing in with Google, if you choose to and if the option is switched on.',
        why: 'Links your Google sign-in to your account. Google sign-in is optional; email codes always work.',
        storage: OUR_SERVERS,
        sharedWith: 'Google confirms your identity to us. Your Google picture may be used as your profile photo.',
        retention: UNTIL_DELETION,
        requirement: 'Optional',
        requirementNote: 'Only if you use Google sign-in (currently switched off).',
      },
      {
        name: 'Consent record',
        category: 'Legal record',
        purpose: 'Proving which version of the Terms and Privacy Policy you accepted, when, and that you confirmed you are 18 or older.',
        why: 'Required by data-protection law to show consent was given.',
        storage: `${OUR_SERVERS}, with the IP address and device user-agent at the time.`,
        sharedWith: 'Not shared.',
        retention: 'For as long as your account exists and up to 180 days after it is deleted, as evidence of consent.',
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
        category: 'Personal info',
        purpose: 'Showing who you are on posts, comments, chats and your profile.',
        why: 'UniConnect is a verified community: members see real names.',
        storage: OUR_SERVERS,
        sharedWith: 'Visible to members of the service.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
      },
      {
        name: 'Profile photo',
        category: 'Photos',
        purpose: 'Your avatar across the app.',
        why: 'Helps members recognise each other.',
        storage: 'Cloudinary (our image host); our servers store only its address. Photos are re-encoded on your phone before upload and location data is not read from them.',
        sharedWith: 'Visible to members. Hosted and delivered by Cloudinary.',
        retention: 'Until you replace it (the old file is deleted) or your account is deleted.',
        requirement: 'Conditional',
        requirementNote: 'Required to finish registration while photo upload is available.',
      },
      {
        name: 'Department, branch, faculty title and designation',
        category: 'Education / employment info',
        purpose: 'Showing your academic affiliation, filtering UniLearn by department, and addressing department announcements.',
        why: 'Department announcements and the UniLearn department filter depend on it.',
        storage: OUR_SERVERS,
        sharedWith: 'Visible to members.',
        retention: UNTIL_DELETION,
        requirement: 'Conditional',
        requirementNote: 'Department is required where your university has departments; branch for students in departments that have branches; title and designation for faculty.',
      },
      {
        name: 'Date of birth',
        category: 'Personal info',
        purpose: 'Confirming you meet the minimum age of 18.',
        why: 'UniConnect is for adults only.',
        storage: OUR_SERVERS,
        sharedWith: 'Never shown to anyone else.',
        retention: UNTIL_DELETION,
        requirement: 'Conditional',
        requirementNote: 'Required for students, optional for faculty.',
      },
      {
        name: 'Gender',
        category: 'Personal info',
        purpose: 'Part of your private profile record.',
        why: 'Collected at registration; "Prefer not to say" is always available. It is not used to rank, target or filter anything.',
        storage: OUR_SERVERS,
        sharedWith: 'Never shown to anyone else.',
        retention: UNTIL_DELETION,
        requirement: 'Required',
        requirementNote: '"Prefer not to say" is an accepted answer.',
      },
      {
        name: 'Bio',
        category: 'Personal info',
        purpose: 'A short description on your profile.',
        why: 'Optional self-description.',
        storage: OUR_SERVERS,
        sharedWith: 'Visible to members.',
        retention: 'Until you clear it or your account is deleted.',
        requirement: 'Optional',
      },
    ],
  },
  {
    id: 'content',
    title: 'What you post and do',
    items: [
      {
        name: 'Posts, photos, polls, quizzes, meetups, team and hackathon posts',
        category: 'User-generated content',
        purpose: 'Showing your posts in the feeds of your university.',
        why: 'This is the core of the service.',
        storage: `${OUR_SERVERS}; photos on Cloudinary.`,
        sharedWith: 'Visible to members of your university (department announcements only to that department).',
        retention: 'Until you delete the post (it disappears for everyone immediately; the record is kept until your account is deleted) or it expires automatically (meetups, polls and full teams). Photos are deleted from Cloudinary when the post is deleted.',
        requirement: 'Optional',
      },
      {
        name: 'Anonymous confessions',
        category: 'User-generated content',
        purpose: 'Posting without your name.',
        why: 'Your name is never shown to other members, but we store who wrote each confession to enforce posting limits, act on abuse and comply with lawful requests.',
        storage: OUR_SERVERS,
        sharedWith: 'Content visible to members; authorship is not revealed in the app.',
        retention: 'As for posts.',
        requirement: 'Optional',
      },
      {
        name: 'Comments, likes, up-ranks, poll votes, quiz answers, "I\'m in", join requests',
        category: 'App interactions',
        purpose: 'Discussion, ranking the feed, poll results, quiz scores and forming teams.',
        why: 'Each one is a feature you use.',
        storage: OUR_SERVERS,
        sharedWith: 'Comments and join requests are visible to the relevant members; vote counts are shown in totals; the post author sees who liked their post in Activity.',
        retention: 'Until you remove it, the post is deleted, or your account is deleted.',
        requirement: 'Optional',
      },
      {
        name: 'Connections',
        category: 'Social graph',
        purpose: 'Connecting with other members, mutual connections, the Connections feed filter.',
        why: 'Feature you choose to use. No one\'s full list of connections is ever shown; only counts and mutual connections.',
        storage: OUR_SERVERS,
        sharedWith: 'The other member of each connection; counts and mutuals are visible to members.',
        retention: 'Until removed or your account is deleted. A declined request is kept for 72 hours to prevent repeat requests.',
        requirement: 'Optional',
      },
      {
        name: 'Messages, message requests and group chats',
        category: 'Messages',
        purpose: 'Private conversations between members.',
        why: 'Feature you choose to use.',
        storage: `${OUR_SERVERS}. Messages are encrypted in transit but are not end-to-end encrypted.`,
        sharedWith: 'The members of the conversation. Notifications about messages never include their text.',
        retention: 'Until deleted by the sender (a deleted message is removed for everyone), the chat is deleted, or your account is deleted.',
        requirement: 'Optional',
      },
      {
        name: 'Activity notifications and read status',
        category: 'App activity',
        purpose: 'Showing what happened while you were away (announcements, likes, requests) and what you have read.',
        why: 'The Activity tab and unread markers.',
        storage: OUR_SERVERS,
        sharedWith: 'Not shared.',
        retention: 'Until the related post or connection is removed, or your account is deleted.',
        requirement: 'Required',
      },
      {
        name: 'Searches for people',
        category: 'App activity',
        purpose: 'Finding members by name.',
        why: 'People search.',
        storage: `Not stored by the app. Search terms can appear in server request logs (kept for ${LOGS}).`,
        sharedWith: 'Not shared.',
        retention: `Server logs only, ${LOGS}.`,
        requirement: 'Optional',
      },
    ],
  },
  {
    id: 'device',
    title: 'Device, notifications and technical data',
    items: [
      {
        name: 'Push notification token, platform and app version',
        category: 'Device identifier',
        purpose: 'Delivering notifications to your phone.',
        why: 'Only collected after you allow notifications.',
        storage: OUR_SERVERS,
        sharedWith: 'Expo (our push service) and, through it, Google Firebase Cloud Messaging (Android) or Apple Push Notification service (iOS), which deliver the notification. They receive the token and the notification title and text.',
        retention: 'Until you sign out on that device, sign out everywhere, uninstall the app or turn notifications off (the token stops working and is deleted), or delete your account.',
        requirement: 'Optional',
      },
      {
        name: 'Notification preferences',
        category: 'App settings',
        purpose: 'Remembering which kinds of notifications you want (messages, announcements, connections, likes & reactions, comments, teams & meetups, post updates).',
        why: 'So we only send what you asked for.',
        storage: OUR_SERVERS,
        sharedWith: 'Not shared.',
        retention: 'Until you change them or your account is deleted.',
        requirement: 'Optional',
      },
      {
        name: 'App preferences and image cache on your device',
        category: 'App settings',
        purpose: 'Opening the app the way you left it (theme, last Home tab, whether you dismissed the notifications prompt) and showing photos without downloading them again.',
        why: 'Convenience and speed only.',
        storage: 'Only on your device (secure storage; browser storage on the web version).',
        sharedWith: 'Not shared; never sent to us.',
        retention: 'Until you sign out, clear app data or uninstall.',
        requirement: 'Optional',
      },
      {
        name: 'Server request logs (IP address, device user-agent, requested address, time, and the recipient address of emails we send)',
        category: 'Diagnostics',
        purpose: 'Operating, securing and debugging the service, and rate-limiting abuse.',
        why: 'Needed to keep the service available and secure.',
        storage: 'Our hosting provider\'s log storage (Railway).',
        sharedWith: 'Our hosting provider.',
        retention: LOGS,
        requirement: 'Required',
      },
      {
        name: 'Photo library access',
        category: 'Device permission',
        purpose: 'Choosing a profile photo or a photo for a post.',
        why: 'Only the single photo you pick is read; the app never browses your library.',
        storage: 'The chosen photo is uploaded as described above; nothing else leaves your phone.',
        sharedWith: 'See "Profile photo" and "Posts".',
        retention: 'As for the photo you uploaded.',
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
        category: 'Legal record',
        purpose: 'Processing your request to delete your account.',
        why: 'Your right to erasure; the record proves the request was handled.',
        storage: `${OUR_SERVERS}: your email at the time, the optional reason, dates and status.`,
        sharedWith: 'Not shared. A confirmation is emailed to you through Brevo.',
        retention: 'Kept after your account is deleted, as evidence that the request was honoured.',
        requirement: 'Optional',
      },
    ],
  },
];

/** Service providers that process personal data on our behalf. */
export const SERVICE_PROVIDERS: { name: string; role: string; location: string }[] = [
  { name: 'Railway', role: 'Hosting of the API server and production database; server logs', location: REGION },
  { name: 'Cloudinary', role: 'Storage and delivery of profile and post photos', location: 'United States' },
  { name: 'Brevo', role: 'Delivery of sign-in codes and service emails', location: 'European Union (France)' },
  { name: 'Expo (650 Industries)', role: 'Push notification relay', location: 'United States' },
  { name: 'Google Firebase Cloud Messaging', role: 'Delivery of notifications to Android devices', location: 'United States / global' },
  { name: 'Apple Push Notification service', role: 'Delivery of notifications to iOS devices', location: 'United States / global' },
  { name: 'Google Sign-In (only if switched on)', role: 'Optional sign-in', location: 'United States / global' },
];
