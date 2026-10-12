import { DATA_INVENTORY, SERVICE_PROVIDERS } from './dataInventory';
import { DELETION_PROCESSING_DAYS, LEGAL_ENTITY, LEGAL_LAST_UPDATED, LEGAL_VERSIONS, MINIMUM_AGE_YEARS } from './entity';
import type { LegalDocument } from './types';

const E = LEGAL_ENTITY;

export const PRIVACY_POLICY: LegalDocument = {
  id: 'privacy',
  title: 'Privacy Policy',
  summary: `How ${E.appName} collects, uses, shares and protects your personal data, and the rights you have over it.`,
  version: LEGAL_VERSIONS.privacy,
  lastUpdated: LEGAL_LAST_UPDATED,
  sections: [
    {
      id: 'who',
      title: '1. Who we are',
      blocks: [
        {
          kind: 'paragraph',
          text: `${E.appName} is a social network for verified members of universities. It is operated by ${E.companyLegalName}, ${E.registeredAddress} ("we", "us"). We are the data fiduciary (under India's Digital Personal Data Protection Act, 2023) and the data controller (under the EU/UK GDPR) for the personal data described here.`,
        },
        {
          kind: 'definitions',
          rows: [
            { term: 'Contact', text: E.contactEmail },
            { term: 'Grievance Officer', text: E.grievanceOfficer },
          ],
        },
      ],
    },
    {
      id: 'summary',
      title: '2. The short version',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'We collect what is needed to run a verified university network: your university email, profile, what you post and send, and basic security data.',
            'We do not sell or rent your personal data, do not show ads, and do not use analytics, advertising or crash-reporting SDKs.',
            'Your email, date of birth and gender are never shown to other members.',
            'Messages are private to their participants but are not end-to-end encrypted. Notifications never contain message text.',
            `You can delete your account from Settings at any time. Requests are processed within ${DELETION_PROCESSING_DAYS} days.`,
            `${E.appName} is for people aged ${MINIMUM_AGE_YEARS} and over.`,
          ],
        },
      ],
    },
    {
      id: 'collect',
      title: '3. Data we collect',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The full list - each item with its purpose, where it is stored, who it is shared with, how long it is kept and whether it is optional - is in Settings -> Legal & Privacy -> Data We Collect & Why. In summary:',
        },
        ...DATA_INVENTORY.map((group) => ({
          kind: 'bullets' as const,
          items: [`${group.title}: ${group.items.map((item) => item.name).join('; ')}.`],
        })),
        {
          kind: 'paragraph',
          text: 'We do not collect your location, contacts, camera or microphone input, advertising identifiers, payment information, or data from other apps.',
        },
      ],
    },
    {
      id: 'use',
      title: '4. How we use it, and our legal bases',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'To provide the service you asked for - your account, profile, feeds, posts, comments, connections, messages and notifications (performance of our contract with you; under the DPDP Act, your consent for these specified purposes).',
            'To verify that you are a member of a university and at least 18 (contract; legitimate interest in keeping the community verified).',
            'To keep accounts and the service secure: sign-in codes, session records, rate limits and abuse prevention (legitimate interests; legal obligations).',
            'To send push notifications you have allowed (consent, which you can withdraw in Settings or in your phone settings).',
            'To send service emails such as sign-in codes and deletion confirmations (contract).',
            'To comply with law, respond to lawful requests and enforce our Terms (legal obligation; legitimate interests).',
          ],
        },
        {
          kind: 'paragraph',
          text: 'We do not use your data for advertising, profiling for marketing, or automated decisions with legal or similarly significant effects. Feed ranking uses up-ranks and post age only.',
        },
      ],
    },
    {
      id: 'share',
      title: '5. Who we share it with',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Other members see what you publish: your name, photo, role, university, department / branch / designation, bio, posts, comments, connection count and mutual connections. Confessions are shown without your name.',
        },
        {
          kind: 'paragraph',
          text: 'Service providers process data for us under contract and only on our instructions:',
        },
        {
          kind: 'definitions',
          rows: SERVICE_PROVIDERS.map((p) => ({ term: p.name, text: `${p.role} (${p.location})` })),
        },
        {
          kind: 'paragraph',
          text: 'We may disclose data when required by law, court order or a lawful request by a government agency, to protect the rights, safety or property of members or the public, or as part of a merger or acquisition (with notice to you). We do not sell or "share" personal data for cross-context behavioural advertising as those terms are defined under California law.',
        },
      ],
    },
    {
      id: 'transfers',
      title: '6. International transfers',
      blocks: [
        {
          kind: 'paragraph',
          text: `Our servers run in ${E.dataHostingRegion}. Some providers listed above process data in other countries, including the United States and the European Union. Where we transfer personal data out of India we do so only to countries not restricted by the Government of India under section 16 of the DPDP Act. For data subject to the GDPR, transfers rely on adequacy decisions or the European Commission's Standard Contractual Clauses.`,
        },
      ],
    },
    {
      id: 'retention',
      title: '7. How long we keep it',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Account, profile and content: while your account exists, then erased when your deletion request is completed.',
            'Sign-in codes: deleted 24 hours after they are issued.',
            'Session records (IP address, device user-agent): deleted 30 days after the session expires.',
            `Server request logs: ${E.logRetention}.`,
            'Push tokens: until you sign out on the device, notifications stop working for it, or your account is deleted.',
            'Each item\'s period is listed in Data We Collect & Why.',
          ],
        },
      ],
    },
    {
      id: 'kept-after-deletion',
      title: '8. Data kept after deletion',
      blocks: [
        {
          kind: 'paragraph',
          text: 'When we complete your deletion request, your account is closed at once (sign-in stops, sessions end, push tokens are removed) and your personal data is erased or irreversibly anonymised, except:',
        },
        {
          kind: 'bullets',
          items: [
            'Registration information may be kept for up to 180 days after the account is closed where the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 require it, and longer if a law enforcement or court order requires us to preserve it.',
            'Your consent records and the record of your deletion request (email, dates, status) are kept as evidence that we met our legal obligations.',
            'Copies in our hosting provider\'s database backups are removed as those backups are overwritten on the provider\'s schedule.',
          ],
        },
      ],
    },
    {
      id: 'rights',
      title: '9. Your rights',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Depending on where you live, you have the right to:',
        },
        {
          kind: 'bullets',
          items: [
            'Access - a summary of the personal data we process and the processing activities (most of it is visible in your profile and Settings).',
            'Correction and completion - edit your profile at any time in Edit Profile; contact us for anything you cannot edit yourself.',
            'Erasure - delete your account in Settings -> Account -> Delete my account, or by emailing us.',
            'Withdraw consent - turn notifications off in Settings or your phone settings; withdraw consent to the service as a whole by deleting your account. Withdrawal does not affect processing before it.',
            'Grievance redressal - complain to our Grievance Officer (below) and, if unresolved, to the Data Protection Board of India.',
            'Nominate - under the DPDP Act, nominate a person to exercise your rights if you die or become incapacitated, by writing to us.',
            'GDPR (EU/UK) - additionally object to or restrict processing, data portability, and complain to your supervisory authority.',
            'California (CCPA/CPRA) - know, delete and correct personal information, and not be discriminated against for using these rights. We do not sell or share personal information and do not use sensitive personal information to infer characteristics.',
          ],
        },
        {
          kind: 'paragraph',
          text: `To use a right that is not available in the app, email ${E.contactEmail} from your university address. We may ask you to confirm your identity with a code. We respond within 30 days (or sooner where the law requires).`,
        },
      ],
    },
    {
      id: 'consent',
      title: '10. Consent and how to withdraw it',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You give consent when you create your account by accepting this Policy and the Terms, and we record the version, date and time. Notification permission is asked separately and only after we explain what you will receive. You can withdraw any consent as described in section 9; if you withdraw consent to the core service, we will close your account.',
        },
      ],
    },
    {
      id: 'children',
      title: '11. Children',
      blocks: [
        {
          kind: 'paragraph',
          text: `${E.appName} is not for anyone under ${MINIMUM_AGE_YEARS}. We ask every member to confirm their age, and students must give a date of birth. We do not knowingly process the personal data of children, do not track or target children, and will delete an account if we learn it belongs to someone under ${MINIMUM_AGE_YEARS}. If you believe a child is using ${E.appName}, contact us.`,
        },
      ],
    },
    {
      id: 'security',
      title: '12. How we protect your data',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'All traffic between the app and our servers is encrypted (HTTPS / TLS).',
            'There are no passwords. Sign-in codes are short-lived, limited in attempts and stored only as hashes. Session tokens are hashed on the server, rotated on every refresh, and a reused token signs the whole session out.',
            'On your phone, session tokens are kept in the operating system\'s secure storage.',
            'Access to data is controlled by our API on every request; direct database access from outside the API is denied by default.',
            'Rate limits protect sign-in and other actions against abuse.',
            'Private fields (email, date of birth, gender) are never included in what other members receive.',
          ],
        },
        {
          kind: 'paragraph',
          text: 'No system is perfectly secure. Keep your university email account secure: anyone who controls it can sign in to your account.',
        },
      ],
    },
    {
      id: 'breach',
      title: '13. If there is a data breach',
      blocks: [
        {
          kind: 'paragraph',
          text: 'If a personal data breach affects you, we will inform the Data Protection Board of India and you without undue delay, as the DPDP Act requires, describing what happened, the likely consequences and what we are doing about it. Where the GDPR applies we will notify the competent supervisory authority within 72 hours where required, and CERT-In within the time it prescribes.',
        },
      ],
    },
    {
      id: 'notifications',
      title: '14. Push notifications',
      blocks: [
        {
          kind: 'paragraph',
          text: 'If you allow notifications, we store a push token for your device and send notifications about messages, message requests, groups you are added to, announcements, connections, likes and other reactions, comments, team and meetup activity, and updates about your posts. You choose which categories you get in Settings -> Notifications. Notification text passes through Expo and Google or Apple to reach your phone, so it is kept short and never includes message text.',
        },
      ],
    },
    {
      id: 'changes',
      title: '15. Changes to this policy',
      blocks: [
        {
          kind: 'paragraph',
          text: 'When we change this policy materially we will update the version and date above, tell you in the app, and ask you to review and accept the new version before you continue. Older versions are available on request.',
        },
      ],
    },
    {
      id: 'contact',
      title: '16. Contact and grievances',
      blocks: [
        {
          kind: 'definitions',
          rows: [
            { term: 'Data fiduciary / controller', text: `${E.companyLegalName}, ${E.registeredAddress}` },
            { term: 'Email', text: E.contactEmail },
            { term: 'Grievance Officer', text: E.grievanceOfficer },
            { term: 'Response time', text: 'Grievances are acknowledged within 24 hours and resolved within 15 days.' },
          ],
        },
      ],
    },
  ],
};
