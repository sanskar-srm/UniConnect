import { DATA_INVENTORY, SERVICE_PROVIDERS } from './dataInventory';
import { LEGAL_ENTITY, LEGAL_LAST_UPDATED, LEGAL_VERSIONS } from './entity';
import type { LegalDocument } from './types';

/**
 * The plain-language data screen. Its version follows the Privacy Policy, which it explains.
 */
export const DATA_WE_COLLECT: LegalDocument = {
  id: 'data',
  title: 'Data We Collect & Why',
  summary: 'The personal data UniConnect handles, why, and for how long.',
  version: LEGAL_VERSIONS.privacy,
  lastUpdated: LEGAL_LAST_UPDATED,
  sections: [
    {
      id: 'not-collected',
      title: 'What we never collect',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Location, contacts, camera or microphone input, advertising or analytics identifiers, and payment details. No ads; we never sell data.',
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
          rows: SERVICE_PROVIDERS.map((p) => ({ term: p.name, text: `${p.role} (${p.location})` })),
        },
      ],
    },
    {
      id: 'choices',
      title: 'Your choices',
      blocks: [
        {
          kind: 'paragraph',
          text: `Edit your profile, manage notifications and delete content or your account in the app. Other requests: ${LEGAL_ENTITY.contactEmail}.`,
        },
      ],
    },
  ],
};
