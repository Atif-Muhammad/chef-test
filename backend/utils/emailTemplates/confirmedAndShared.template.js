const env = require('../../config/env');
const { formatGroupedList } = require('./shoppingListShared.template');
const { servingsSummary } = require('../servings');

// One email for "menu confirmed" + "shopping list ready"
module.exports = ({ user, visit, shoppingList }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const subject = `Private Chef Missy - Your menu is confirmed and your shopping list is ready`;
  const shopping = visit.shoppingRequested
    ? 'You asked Chef Missy to do the shopping (+AED 50), so there is nothing for you to buy. The list is below for reference.'
    : 'Please buy these ingredients before your menu date.';
  const message = `
Hello ${user.name},

Your menu has been confirmed. Your shopping list is ready!

Date: ${visitDateFormatted}
Time slot: ${visit.arrivalWindow || 'To be confirmed'}
Servings: ${servingsSummary(visit)}

${shopping}

${formatGroupedList(shoppingList || [])}

View your menu and shopping list anytime:
${env.CLIENT_URL}/visits/${visit._id}#shopping-list

Warm regards,
Private Chef Missy
`;

  return { subject, text: message.trim() };
};
