import { DELETION_PROCESSING_DAYS, LEGAL_ENTITY, LEGAL_LAST_UPDATED, LEGAL_VERSIONS, MINIMUM_AGE_YEARS } from './entity';
import type { LegalDocument } from './types';

const E = LEGAL_ENTITY;

export const TERMS: LegalDocument = {
  id: 'terms',
  title: 'Terms & Conditions',
  summary: `The agreement between you and ${E.companyLegalName} for using ${E.appName}.`,
  version: LEGAL_VERSIONS.terms,
  lastUpdated: LEGAL_LAST_UPDATED,
  sections: [
    {
      id: 'agreement',
      title: '1. Agreement',
      blocks: [
        {
          kind: 'paragraph',
          text: `By using ${E.appName} you agree to these Terms and the Privacy Policy.`,
        },
      ],
    },
    {
      id: 'eligibility',
      title: '2. Eligibility',
      blocks: [
        {
          kind: 'paragraph',
          text: `You must be ${MINIMUM_AGE_YEARS} or older, a current member of a supported university, and use your own university email. One account per person, with accurate details.`,
        },
      ],
    },
    {
      id: 'account',
      title: '3. Your account',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You are responsible for your account and for keeping your university email secure.',
        },
      ],
    },
    {
      id: 'rules',
      title: '4. Acceptable use',
      blocks: [
        { kind: 'paragraph', text: 'You must not:' },
        {
          kind: 'bullets',
          items: [
            'harass, threaten, impersonate or discriminate against anyone;',
            'post unlawful, hateful, explicit or infringing content, or content prohibited by Rule 3(1)(b) of the IT Rules, 2021;',
            'share others\' personal information without permission or use confessions to target people;',
            'spam, scam, cheat on assessments or breach academic integrity rules;',
            'scrape, reverse engineer, bypass security or disrupt the service.',
          ],
        },
      ],
    },
    {
      id: 'content',
      title: '5. Your content',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You own what you post and grant us a non-exclusive, royalty-free licence to host and display it to operate the service. You are responsible for it. Confession authorship may be disclosed where the law requires.',
        },
      ],
    },
    {
      id: 'moderation',
      title: '6. Moderation',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We may remove content and suspend or close accounts that break these Terms or the law. Meetups, polls, quizzes and full team posts are removed automatically after they end.',
        },
      ],
    },
    {
      id: 'ip',
      title: '7. Intellectual property',
      blocks: [
        {
          kind: 'paragraph',
          text: `The app, its name and logo belong to ${E.companyLegalName}. You receive a personal, revocable licence to use it.`,
        },
      ],
    },
    {
      id: 'termination',
      title: '8. Ending your account',
      blocks: [
        {
          kind: 'paragraph',
          text: `You can delete your account in Settings at any time; requests are processed within ${DELETION_PROCESSING_DAYS} days.`,
        },
      ],
    },
    {
      id: 'liability',
      title: '9. Disclaimers and liability',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The service is provided "as is". Member content is not verified by us. To the extent the law allows, we are not liable for indirect losses, and our total liability is limited to INR 5,000. Mandatory consumer rights are not affected. You indemnify us against claims caused by your content or breach of these Terms.',
        },
      ],
    },
    {
      id: 'law',
      title: '10. Governing law and changes',
      blocks: [
        {
          kind: 'paragraph',
          text: `These Terms are governed by the laws of ${E.governingLaw}. Material changes require your acceptance in the app.`,
        },
      ],
    },
    {
      id: 'contact',
      title: '11. Contact',
      blocks: [
        {
          kind: 'definitions',
          rows: [
            { term: 'Email', text: E.contactEmail },
            { term: 'Grievance Officer', text: E.grievanceOfficer },
          ],
        },
      ],
    },
  ],
};
