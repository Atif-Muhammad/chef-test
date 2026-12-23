import React from 'react';
import LegalPage from '../../components/shared/LegalPage';

const sections = [
  {
    heading: 'About the service',
    paragraphs: [
      'Private Chef Missy provides personal chef services. The client app lets you browse dishes, select menus for upcoming bookings, save favourites, receive shopping lists and track your bookings.',
    ],
  },
  {
    heading: 'Your account',
    list: [
      'You must give accurate information and verify your email address when you sign up.',
      'You are responsible for keeping your password private and for all activity under your account.',
      'Tell us straight away if you think someone else has used your account.',
      'We may suspend or close accounts that are misused or that break these terms.',
    ],
  },
  {
    heading: 'Menus and bookings',
    list: [
      'Submitting a menu is a request. A booking is only confirmed once Chef Missy confirms it in the app or by email.',
      'Some ingredients may not always be available. We may suggest substitutions and will let you know about any change.',
      'Please give accurate booking details, including the number of guests.',
      'Rescheduling requests must be made at least 24 hours in advance and are subject to availability. If no alternative slot is available, we will skip that week without a service charge. Any groceries already purchased will remain chargeable.',
      'Bookings must be made at least 48 hours in advance. Morning slots start from 10:00 AM and afternoon slots from 3:00 PM.',
    ],
  },
  {
    heading: 'Allergies and dietary needs',
    paragraphs: [
      'You must tell us about every allergy, intolerance and dietary requirement for everyone who will eat the food, and keep this information up to date in your profile.',
      'We take great care to avoid allergens you have told us about. However, food may be prepared in kitchens where common allergens are present, and we cannot guarantee that any dish is completely free of trace allergens. Please consider this carefully if you have a severe allergy.',
    ],
  },
  {
    heading: 'Pricing and payment',
    paragraphs: [
      'Prices, ingredient costs and payment terms are agreed with Chef Missy directly before your booking. Nothing in the app is a charge unless it has been agreed with you.',
      'You normally buy the ingredients yourself using the shopping list provided. Grocery shopping by Chef Missy is an optional service for an extra AED 50, and the cost of groceries is charged separately.',
    ],
  },
  {
    heading: 'Food safety and storage',
    paragraphs: [
      'Once your meals are prepared, please follow the storage and reheating instructions provided. We are not responsible for food that is stored or handled incorrectly after it has been prepared.',
    ],
  },
  {
    heading: 'Acceptable use',
    paragraphs: [
      'Do not misuse the app: for example, do not try to access other users’ data, interfere with the service, send automated requests, or upload harmful content.',
    ],
  },
  {
    heading: 'Content and intellectual property',
    paragraphs: [
      'Recipes, photos, text and branding in the app belong to Private Chef Missy and are for your personal use only.',
    ],
  },
  {
    heading: 'Liability',
    paragraphs: [
      'We provide the service with reasonable care and skill. To the extent permitted by law, we are not liable for indirect or consequential losses. Nothing in these terms limits liability that cannot be limited by law.',
    ],
  },
  {
    heading: 'Privacy',
    paragraphs: ['Our Privacy Policy explains how we handle your personal information and forms part of these terms.'],
  },
  {
    heading: 'Changes to these terms',
    paragraphs: [
      'We may update these terms from time to time. The date at the top of this page shows the latest version. If you keep using the service after a change, you accept the updated terms.',
    ],
  },
  {
    heading: 'Contact us',
    paragraphs: [
      'For any question about these terms, contact Chef Missy using the contact details on our website, or reply to any email you have received from us.',
    ],
  },
];

export default function TermsAndConditions() {
  return (
    <LegalPage
      title="Service Terms"
      updated="December 22, 2026"
      intro="These terms apply when you create an account with Private Chef Missy and use our website and client app. Please read them carefully. By creating an account, you agree to them."
      sections={sections}
    />
  );
}
