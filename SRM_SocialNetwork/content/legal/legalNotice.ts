import { LEGAL_ENTITY, LEGAL_LAST_UPDATED } from './entity';
import { DIRECT_DEPENDENCIES, OPEN_SOURCE_GENERATED_AT, TRANSITIVE_DEPENDENCIES } from './openSourceLicenses';
import type { LegalDocument } from './types';

const E = LEGAL_ENTITY;

export const LEGAL_NOTICE: LegalDocument = {
  id: 'legal-notice',
  title: 'Intellectual Property & Legal Notice',
  summary: `Who owns ${E.appName}, what you may and may not do with it, how to report infringement, and the open-source software it is built with.`,
  version: '1.0',
  lastUpdated: LEGAL_LAST_UPDATED,
  sections: [
    {
      id: 'ownership',
      title: '1. Ownership',
      blocks: [
        {
          kind: 'paragraph',
          text: `${E.appName}, including its software, design, text, graphics, logo and the name "${E.appName}", is owned by ${E.companyLegalName} or its licensors and is protected by copyright, trademark and other intellectual-property laws. All rights not expressly granted are reserved.`,
        },
        {
          kind: 'paragraph',
          text: `${E.appName} is an independent service. University names identify where members study or work and do not mean that a university operates, sponsors or endorses ${E.appName}, unless that is stated separately in writing.`,
        },
      ],
    },
    {
      id: 'licence',
      title: '2. Your licence to use the app',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We grant you a personal, limited, non-exclusive, non-transferable, non-sublicensable and revocable licence to install and use the app on devices you control, for your own non-commercial use of the service, in line with the Terms & Conditions. App store terms (Apple, Google) also apply to your download.',
        },
      ],
    },
    {
      id: 'prohibited',
      title: '3. Prohibited uses',
      blocks: [
        {
          kind: 'bullets',
          items: [
            'Reverse engineering, decompiling or disassembling the app, except where the law permits this despite the restriction.',
            'Scraping, crawling or bulk-collecting content or member information, by any automated means.',
            'Copying, redistributing, reselling, renting or sublicensing the app or its content, or building a competing product from them.',
            'Removing or altering copyright, trademark or other notices.',
            'Using our name or logo without written permission.',
            'Misusing the service: bypassing verification or security, interfering with its operation, or using it to break the law or the rights of others.',
          ],
        },
      ],
    },
    {
      id: 'ugc',
      title: '4. Content posted by members',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Members own the content they post and grant us a limited licence to operate the service with it (Terms, section 6). Member content does not reflect our views. Do not copy or reuse another member\'s posts, photos or messages outside UniConnect without their permission.',
        },
      ],
    },
    {
      id: 'infringement',
      title: '5. Reporting infringement',
      blocks: [
        {
          kind: 'paragraph',
          text: `If you believe content on ${E.appName} infringes your copyright or trademark, send a notice to ${E.contactEmail} (subject: "IP notice") with:`,
        },
        {
          kind: 'bullets',
          items: [
            'your name and contact details, and whether you act for the rights owner;',
            'a description of the work or mark you say is infringed;',
            'where the content is in the app (for example the author\'s name, the post text and date, or a screenshot);',
            'a statement that you believe in good faith that the use is not authorised by the owner, its agent or the law;',
            'a statement that the information is accurate and, under penalty of perjury where applicable, that you are the owner or authorised to act for them;',
            'your physical or electronic signature.',
          ],
        },
        {
          kind: 'paragraph',
          text: `We act on valid notices under section 52(1)(c) of the Copyright Act, 1957 and the Information Technology Act, 2000 and its rules (and, where it applies, the US Digital Millennium Copyright Act), and may remove the content and notify the member who posted it, who may send a counter-notice. Repeat infringers' accounts are closed. Grievances can also be sent to our Grievance Officer: ${E.grievanceOfficer}.`,
        },
      ],
    },
    {
      id: 'disclaimer',
      title: '6. Disclaimers',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The app and its content are provided "as is", without warranties of any kind to the extent the law allows. Academic content posted by members, including quiz answers, is not checked by us or by any university.',
        },
      ],
    },
    {
      id: 'liability',
      title: '7. Limitation of liability',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Our liability is limited as set out in section 12 of the Terms & Conditions.',
        },
      ],
    },
    {
      id: 'law',
      title: '8. Governing law',
      blocks: [
        {
          kind: 'paragraph',
          text: `This notice is governed by the laws of ${E.governingLaw}, as are the Terms & Conditions.`,
        },
      ],
    },
    {
      id: 'contact',
      title: '9. Contact',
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
      title: '10. Open-source software',
      blocks: [
        {
          kind: 'paragraph',
          text: `${E.appName} is built with the open-source software below. Each package is used under its own licence, whose full text is included with the package at its source. The Inter typeface is used under the SIL Open Font License 1.1. List generated on ${OPEN_SOURCE_GENERATED_AT}.`,
        },
        { kind: 'packages', packages: DIRECT_DEPENDENCIES },
      ],
    },
    {
      id: 'open-source-all',
      title: '11. All other open-source packages, by licence',
      blocks: [
        {
          kind: 'paragraph',
          text: 'Packages installed with the ones above (including build tools that are not shipped in the app).',
        },
        { kind: 'licenseGroups', groups: TRANSITIVE_DEPENDENCIES },
      ],
    },
  ],
};
