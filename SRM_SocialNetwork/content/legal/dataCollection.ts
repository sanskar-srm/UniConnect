import { DATA_INVENTORY, SERVICE_PROVIDERS } from './dataInventory';
import { LEGAL_ENTITY, LEGAL_LAST_UPDATED, LEGAL_VERSIONS } from './entity';
import type { LegalDocument } from './types';

/**
 * The plain-language data screen. Its version follows the Privacy Policy, which it explains.
 */
export const DATA_WE_COLLECT: LegalDocument = {
  id: 'data',
  title: 'Data We Collect & Why',
  summary:
    'Every piece of personal data UniConnect handles: what it is, why we need it, where it lives, who sees it, how long we keep it, and whether you can say no.',
  version: LEGAL_VERSIONS.privacy,
  lastUpdated: LEGAL_LAST_UPDATED,
  sections: [
    {
      id: 'not-collected',
      title: 'What we never collect',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Your location (precise or approximate)',
            'Your contacts, camera, microphone, or any photo other than the one you pick',
            'Advertising identifiers, analytics or crash-reporting data - there are no such SDKs in the app',
            'Payment details',
          ],
        },
        {
          kind: 'callout',
          text: 'We do not sell your data and there are no ads.',
        },
      ],
    },
    ...DATA_INVENTORY.map((group) => ({
      id: group.id,
      title: group.title,
      blocks: [{ kind: 'dataItems' as const, items: group.items }],
    })),
    {
      id: 'providers',
      title: 'Service providers',
      blocks: [
        {
          kind: 'definitions',
          rows: SERVICE_PROVIDERS.map((p) => ({ term: p.name, text: `${p.role} - ${p.location}` })),
        },
      ],
    },
    {
      id: 'choices',
      title: 'Your choices',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Edit or clear your profile in Edit Profile.',
            'Turn notification categories on or off in Settings -> Notifications.',
            'Delete posts, comments and messages at any time.',
            'Delete your account in Settings -> Account -> Delete my account.',
            `Ask for anything else at ${LEGAL_ENTITY.contactEmail}.`,
          ],
        },
      ],
    },
  ],
};
