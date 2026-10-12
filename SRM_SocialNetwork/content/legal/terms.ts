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
          text: `These Terms are a contract between you and ${E.companyLegalName} ("we", "us"), the operator of ${E.appName}. By creating an account or using ${E.appName} you agree to these Terms and to our Privacy Policy. If you do not agree, do not use the service.`,
        },
      ],
    },
    {
      id: 'eligibility',
      title: '2. Who can use UniConnect',
      blocks: [
        {
          kind: 'bullets',
          items: [
            `You must be at least ${MINIMUM_AGE_YEARS} years old.`,
            'You must be a current student or staff member of a supported university and sign up with your own university email address.',
            'You may have one account, must give accurate information, and must keep it accurate.',
            'You may not use the service if we have previously closed your account for breaking these Terms, or if the law forbids you from using it.',
          ],
        },
      ],
    },
    {
      id: 'account',
      title: '3. Your account',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You sign in with one-time codes sent to your university email. You are responsible for keeping that email account secure and for activity on your UniConnect account. Tell us at once if you think someone else has access.',
        },
      ],
    },
    {
      id: 'rules',
      title: '4. Community rules',
      blocks: [
        { kind: 'paragraph', text: 'You agree not to post, send or do anything that:' },
        {
          kind: 'bullets',
          items: [
            'harasses, bullies, threatens, defames, or discriminates against anyone, or is hateful, sexually explicit, obscene or violent;',
            'is unlawful, or is prohibited under Rule 3(1)(b) of the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, including content that is harmful to children, infringes intellectual property, impersonates another person, threatens the unity, integrity, security or sovereignty of India, or contains malware;',
            'shares someone else\'s personal information, photos or messages without their permission;',
            'impersonates a person, a faculty member or the university, or misrepresents your role;',
            'is spam, a scam, commercial solicitation unrelated to university life, or misleading;',
            'uses anonymous confessions to target, expose or harass identifiable people;',
            'cheats on assessments or shares material in breach of your university\'s academic integrity rules.',
          ],
        },
      ],
    },
    {
      id: 'restrictions',
      title: '5. Usage restrictions',
      blocks: [
        { kind: 'paragraph', text: 'You must not:' },
        {
          kind: 'bullets',
          items: [
            'copy, scrape, crawl or harvest content or member data by automated means;',
            'reverse engineer, decompile or disassemble the app, except to the extent the law allows despite this restriction;',
            'circumvent university-domain verification, rate limits or any security measure, or access accounts or data that are not yours;',
            'interfere with, overload or disrupt the service or its infrastructure;',
            'resell, sublicense, redistribute or build a competing service from the app or its content;',
            'use the service in breach of any law.',
          ],
        },
      ],
    },
    {
      id: 'content',
      title: '6. Your content',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You keep ownership of what you post. You give us a non-exclusive, worldwide, royalty-free licence to host, store, reproduce, display and distribute it within the service, only to operate and improve UniConnect. The licence ends when the content is deleted, except for copies other members already hold (for example messages they received) and copies we must keep by law.',
        },
        {
          kind: 'paragraph',
          text: 'You are responsible for your content and confirm you have the rights to post it. Confessions are shown without your name, but we know who wrote them and may disclose this where the law requires.',
        },
      ],
    },
    {
      id: 'moderation',
      title: '7. Moderation and automatic removal',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We may remove content or restrict, suspend or close accounts that break these Terms or the law, and we act on lawful orders and on grievances as the IT Rules require. Removed posts may be shown as "Deleted by Admin". Some posts end on their own: meetups are removed 30 minutes after they start, polls and quizzes one hour after voting closes, and full team posts one hour after the last place is taken.',
        },
      ],
    },
    {
      id: 'messaging',
      title: '8. Messages and connections',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You can message another member only after they accept a message request. Messages are private between the members of a conversation but are not end-to-end encrypted. A deleted message is removed for everyone. Connecting with someone does not give them access to your messages.',
        },
      ],
    },
    {
      id: 'ip',
      title: '9. Our intellectual property',
      blocks: [
        {
          kind: 'paragraph',
          text: `The app, its design, code, name and logo belong to ${E.companyLegalName} or its licensors. We give you a personal, non-exclusive, non-transferable, revocable licence to use the app for its intended purpose. See the Intellectual Property & Legal Notice for details and open-source attributions.`,
        },
      ],
    },
    {
      id: 'termination',
      title: '10. Ending your account',
      blocks: [
        {
          kind: 'paragraph',
          text: `You can request deletion of your account at any time from Settings -> Account -> Delete my account. Requests are processed within ${DELETION_PROCESSING_DAYS} days and you can cancel while the request is pending. We may suspend or close your account for a serious or repeated breach of these Terms, or where the law requires; where appropriate we will tell you why. Sections 6, 9 and 11 to 14 survive termination.`,
        },
      ],
    },
    {
      id: 'disclaimer',
      title: '11. Disclaimers',
      blocks: [
        {
          kind: 'paragraph',
          text: 'The service is provided "as is" and "as available". Content is created by members and does not represent our views; we do not verify it and do not guarantee that it is accurate, including academic material. To the extent the law allows, we disclaim all implied warranties, including of merchantability, fitness for a particular purpose and non-infringement. Nothing in these Terms limits rights you have under consumer protection law that cannot be excluded.',
        },
      ],
    },
    {
      id: 'liability',
      title: '12. Limitation of liability',
      blocks: [
        {
          kind: 'paragraph',
          text: 'To the extent the law allows, we are not liable for indirect, incidental, special, consequential or punitive damages, or for loss of data, profits or goodwill, arising from your use of the service or from content or conduct of other members. Our total liability for any claim relating to the service is limited to INR 5,000. These limits do not apply to liability that cannot be limited by law, such as for fraud or for death or personal injury caused by negligence.',
        },
      ],
    },
    {
      id: 'indemnity',
      title: '13. Indemnity',
      blocks: [
        {
          kind: 'paragraph',
          text: 'You agree to compensate us for reasonable losses and costs arising from claims by others caused by your content or your breach of these Terms, to the extent the law allows.',
        },
      ],
    },
    {
      id: 'law',
      title: '14. Governing law and disputes',
      blocks: [
        {
          kind: 'paragraph',
          text: `These Terms are governed by the laws of ${E.governingLaw}, and the courts there have exclusive jurisdiction, without depriving you of the protection of mandatory laws of the country where you live. Before going to court, please contact our Grievance Officer so we can try to resolve the issue.`,
        },
      ],
    },
    {
      id: 'changes',
      title: '15. Changes to these Terms',
      blocks: [
        {
          kind: 'paragraph',
          text: 'We may update these Terms. For material changes we will update the version and date, tell you in the app, and ask you to accept the new version before you continue. If you do not accept, you can delete your account.',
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
            { term: 'Operator', text: `${E.companyLegalName}, ${E.registeredAddress}` },
            { term: 'Email', text: E.contactEmail },
            { term: 'Grievance Officer', text: `${E.grievanceOfficer} - complaints are acknowledged within 24 hours and resolved within 15 days.` },
          ],
        },
      ],
    },
  ],
};
