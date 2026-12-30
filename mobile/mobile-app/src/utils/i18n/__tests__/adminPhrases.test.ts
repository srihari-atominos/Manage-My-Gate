import i18n from '../index';
import { ADMIN_PHRASES } from '../adminPhrases';

const SEEN = [
  ...Object.keys(ADMIN_PHRASES),
  'Resident pass', 'Today', 'Tomorrow', 'Delivery', 'Cab company', 'Vehicle type', 'How often', 'One time', 'Repeats every week',
  'Delivery partner', 'Deliver to', 'Service category', 'Comes by', 'By walk', 'Vehicle', 'Government ID (optional)', 'Event name',
  'Number of people', 'Phone number (optional)', 'More details (optional)', 'Outside', 'Community', 'Resident', 'All',
  'All Passes', 'Walk-ins', 'Logs', 'Blacklist', 'Gate Console', 'Settings', 'Visitor Management', 'Create Pass',
  'Select the cab company.', 'Select the delivery partner.', 'Other', 'Select the service category.', 'Create pass',
  'Please enter the guest name.', 'Please enter the guest phone number.', 'Please enter a valid phone number.', 'Please enter the service staff / contractor name.',
];

describe('admin pass wording', () => {
  afterAll(() => i18n.setLanguage('en'));
  it.each(['hi', 'ta', 'te', 'kn', 'ml', 'ar'] as const)('is translated in %s', async (code) => {
    await i18n.setLanguage(code);
    expect(SEEN.filter((phrase) => i18n.translateText(phrase) === phrase)).toEqual([]);
  });
});
