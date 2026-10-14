import { LEGAL_ENTITY, LEGAL_LAST_UPDATED } from './entity';
import { DIRECT_DEPENDENCIES, OPEN_SOURCE_GENERATED_AT, TRANSITIVE_DEPENDENCIES } from './openSourceLicenses';
import type { LegalDocument } from './types';

const E = LEGAL_ENTITY;

export const LEGAL_NOTICE: LegalDocument = {
  id: 'legal-notice',
  title: 'Intellectual Property & Legal Notice',
  summary: `Ownership, permitted use and open-source software in ${E.appName}.`,
  version: '1.0',
  lastUpdated: LEGAL_LAST_UPDATED,
  sections: [
    {
      id: 'ownership',
      title: '1. Ownership',
      blocks: [
        {
          kind: 'paragraph',
          text: `${E.appName}, its software, design, name and logo are owned by ${E.companyLegalName}. All rights reserved. ${E.appName} is independent and not endorsed by any university unless stated in writing.`,
        },
      ],
    },
    {
      id: 'licence',
      title: '2. Permitted use',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You may use the app for personal, non-commercial purposes under the Terms & Conditions. You may not copy, scrape, reverse engineer, redistribute or use our name or logo without permission.',
        },
      ],
    },
    {
      id: 'infringement',
      title: '3. Reporting infringement',
      blocks: [
        {
          kind: 'paragraph',
          text: `Send infringement notices to ${E.contactEmail} (subject "IP notice") with your contact details, the work concerned, where it appears in the app, and a good-faith statement that you own or represent the rights. We act under the Copyright Act, 1957 and the IT Act, 2000.`,
        },
      ],
    },
    {
      id: 'contact',
      title: '4. Contact',
      blocks: [
        {
          kind: 'definitions',
          rows: [
            { term: 'Operator', text: `${E.companyLegalName}, ${E.registeredAddress}` },
            { term: 'Email', text: E.contactEmail },
            { term: 'Grievance Officer', text: E.grievanceOfficer },
          ],
        },
      ],
    },
    {
      id: 'open-source',
      title: '5. Open-source software',
      blocks: [
        {
          kind: 'paragraph',
          text: `Each package is used under its own licence. Inter typeface: SIL Open Font License 1.1. Generated ${OPEN_SOURCE_GENERATED_AT}.`,
        },
        { kind: 'packages', packages: DIRECT_DEPENDENCIES },
      ],
    },
    {
      id: 'open-source-all',
      title: '6. Other open-source packages',
      blocks: [{ kind: 'licenseGroups', groups: TRANSITIVE_DEPENDENCIES }],
    },
  ],
};
