const env = require('../../config/env');
const { servingsSummary } = require('../servings');

module.exports = ({ user, visit, missingItems = [] }) => {
  const dateInputValue = new Date(visit.visitDate).toISOString().split('T')[0];
  const directSelectionUrl = `${env.CLIENT_URL}/cart?date=${dateInputValue}&visitId=${visit._id}`;

  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const missingListText =
    missingItems.length > 0
      ? missingItems.map((item) => `  • ${item}`).join('\n')
      : '  • Choose your dishes (up to 7)';

  const subject = `Private Chef Missy - Please choose your dishes for ${visitDateFormatted}`;
  const message = `
Hello ${user.name},

Chef Missy has reserved ${visitDateFormatted} for you.

--- Your Booking ---
Scheduled Date: ${visitDateFormatted}
Time slot: ${visit.arrivalWindow || 'To be confirmed'}
Servings: ${servingsSummary(visit)}

To complete your menu, please add the missing details:
${missingListText}

Open your menu using the link below:
${directSelectionUrl}

We look forward to preparing your meals.

Warm regards,
Private Chef Missy
`;

  return { subject, text: message.trim() };
};
