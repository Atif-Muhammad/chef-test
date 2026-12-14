import React from 'react';
import LegalPage from '../../components/shared/LegalPage';

const sections = [
  {
    heading: 'Information we collect',
    paragraphs: ['When you create an account and plan visits, we collect only what we need to cook for you safely:'],
    list: [
      'Account details: your name, email address and a securely hashed password (we never store your password in plain text).',
      'Contact and visit details: phone number, address or location, visit dates, arrival windows and the number of adults and children (including children’s ages) in your household.',
      'Food and health information: allergies, dietary preferences, disliked ingredients and special requests.',
      'Activity in the app: dishes you select or favourite, your visit history, shopping lists and in-app notifications.',
    ],
  },
  {
    heading: 'How we use your information',
    list: [
      'To plan, prepare and deliver your meals, and to check selected dishes against your allergies.',
      'To send you service emails: email verification and password reset codes, order confirmations, visit reminders, status updates and shared shopping lists.',
      'To keep your account secure, including detecting abuse and preventing unauthorised access.',
    ],
    paragraphs: ['We do not use your information for advertising and we do not sell it to anyone.'],
  },
  {
    heading: 'Allergy and health information',
    paragraphs: [
      'Allergy and dietary information is sensitive. It is visible only to you and to Chef Missy’s team for the purpose of preparing your food, and it is never shared for any other purpose.',
    ],
  },
  {
    heading: 'Cookies',
    paragraphs: [
      'We use only essential cookies that keep you signed in. They are marked secure and HTTP-only and are not used for tracking or analytics.',
    ],
  },
  {
    heading: 'Sharing with service providers',
    paragraphs: [
      'We rely on trusted providers to run the service, such as our hosting, database and email delivery providers. They process data only on our instructions and only as needed to provide the service.',
      'We may also disclose information if required by law.',
    ],
  },
  {
    heading: 'Data retention',
    paragraphs: [
      'We keep your account information while your account is active. Verification codes expire after 10 minutes and are deleted automatically. If you ask us to close your account, we will delete or anonymise your personal information unless we must keep it to meet legal obligations.',
    ],
  },
  {
    heading: 'Security',
    paragraphs: [
      'We protect your data with encrypted connections, hashed passwords, one-time email codes and access controls that limit each account to its own information. No system is perfectly secure, so please keep your password private.',
    ],
  },
  {
    heading: 'Your rights',
    paragraphs: [
      'You can view and update your profile at any time in the app. You may also ask us for a copy of your information, ask us to correct it, or ask us to delete your account.',
    ],
  },
  {
    heading: 'Changes to this policy',
    paragraphs: [
      'We may update this policy from time to time. When we make significant changes we will update the date at the top of this page and, where appropriate, let you know by email.',
    ],
  },
  {
    heading: 'Contact us',
    paragraphs: [
      'For any privacy question or request, contact Chef Missy using the contact details on our website, or reply to any email you have received from us.',
    ],
  },
];

export default function PrivacyPolicy() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="December 7, 2026"
      intro="Private Chef Missy (“we”, “us”) respects your privacy. This policy explains what personal information we collect when you use our website and client app, how we use it, and the choices you have."
      sections={sections}
    />
  );
}
