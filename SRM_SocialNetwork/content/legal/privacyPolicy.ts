import { DATA_INVENTORY, SERVICE_PROVIDERS } from './dataInventory';
import { DELETION_PROCESSING_DAYS, LEGAL_ENTITY, LEGAL_LAST_UPDATED, LEGAL_VERSIONS, MINIMUM_AGE_YEARS } from './entity';
import type { LegalDocument } from './types';

const E = LEGAL_ENTITY;

export const PRIVACY_POLICY: LegalDocument = {
  id: 'privacy',
  title: 'Privacy Policy',
  summary: `How ${E.appName} handles your personal data.`,
  version: LEGAL_VERSIONS.privacy,
  lastUpdated: LEGAL_LAST_UPDATED,
  sections: [
    {
      id: 'who',
      title: '1. Who we are',
      blocks: [
        {
          kind: 'paragraph',
          text: `${E.appName} is operated by ${E.companyLegalName}, ${E.registeredAddress}. We are the data fiduciary under India's DPDP Act, 2023 and the controller under the GDPR.`,
        },
      ],
    },
    {
      id: 'collect',
      title: '2. What we collect',
      blocks: [
        ...DATA_INVENTORY.map((group) => ({
          kind: 'bullets' as const,
          items: [`${group.title}: ${group.items.map((item) => item.name).join('; ')}.`],
        })),
        {
          kind: 'paragraph',
          text: 'We do not collect location, contacts, camera or microphone input, advertising identifiers or payment details. Details are in Data We Collect & Why.',
        },
      ],
    },
    {
      id: 'use',
      title: '3. How we use it',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'To provide the service and verify university membership (contract; consent).',
            'To keep accounts secure and prevent abuse (legitimate interests; legal obligation).',
            'To send notifications you allow (consent) and service emails (contract).',
            'To comply with the law.',
          ],
        },
        {
          kind: 'paragraph',
          text: 'We do not sell your data, show ads, or use it for profiling or automated decisions.',
        },
      ],
    },
    {
      id: 'share',
      title: '4. Sharing',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Members see your public profile and what you post. Your email, date of birth and gender are never shown. Confessions are shown without your name. Service providers process data on our instructions:',
        },
        {
          kind: 'definitions',
          rows: SERVICE_PROVIDERS.map((p) => ({ term: p.name, text: `${p.role} (${p.location})` })),
        },
        {
          kind: 'paragraph',
          text: `We disclose data only where the law requires it. Servers run in ${E.dataHostingRegion}; transfers abroad follow the DPDP Act and, where applicable, GDPR safeguards.`,
        },
      ],
    },
    {
      id: 'retention',
      title: '5. Retention',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Account and content: until your account is deleted.',
            'Activity notifications: 7 days.',
            'Sign-in codes: 24 hours. Session records: 30 days after expiry.',
            `Server logs: ${E.logRetention}.`,
            'After deletion, registration data may be kept for up to 180 days where the IT Rules, 2021 require it, and consent and deletion records are kept as evidence.',
          ],
        },
      ],
    },
    {
      id: 'rights',
      title: '6. Your rights',
      blocks: [
        {
          kind: 'paragraph',
          text: `You can access, correct and erase your data, withdraw consent, nominate a representative, and raise a grievance with us and then the Data Protection Board of India. GDPR and CCPA rights apply where relevant. Edit your profile or delete your account in the app (processed within ${DELETION_PROCESSING_DAYS} days); for anything else email ${E.contactEmail}. We respond within 30 days.`,
        },
      ],
    },
    {
      id: 'children',
      title: '7. Age',
      blocks: [
        {
          kind: 'paragraph',
          text: `${E.appName} is for people aged ${MINIMUM_AGE_YEARS} and over. Accounts found to belong to anyone younger are deleted.`,
        },
      ],
    },
    {
      id: 'security',
      title: '8. Security',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Traffic is encrypted, sign-in codes and session tokens are hashed, tokens on your phone use secure storage, and access is rate-limited. Messages are not end-to-end encrypted. We report data breaches to the Data Protection Board and affected users as the law requires.',
        },
      ],
    },
    {
      id: 'changes',
      title: '9. Changes',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Material changes are announced in the app and require your acceptance before you continue.',
        },
      ],
    },
    {
      id: 'contact',
      title: '10. Contact',
      blocks: [
        {
          kind: 'definitions',
          rows: [
            { term: 'Email', text: E.contactEmail },
            {
              term: 'Grievance Officer',
              text: `${E.grievanceOfficer}. Acknowledged within 24 hours, resolved within 15 days.`,
            },
          ],
        },
      ],
    },
  ],
};
