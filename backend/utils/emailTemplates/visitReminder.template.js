const env = require('../../config/env');
const { servingsSummary } = require('../servings');
const { reminderText } = require('../reminder');

module.exports = ({ user, visit }) => {
  const { when, groceries } = reminderText(visit);
  const clientShops = visit.shoppingListShared && !visit.shoppingRequested;
  const message = `
Hello ${user.name},

This is a friendly reminder that Chef Missy will prepare your menu ${when}.
${groceries ? `\n${groceries}\n` : ''}
Servings: ${servingsSummary(visit)}

${clientShops ? 'Your shopping list' : 'Your menu'}:
${env.CLIENT_URL}/visits/${visit._id}${clientShops ? '#shopping-list' : ''}

If you have any questions, please let us know.

Warm regards,
Private Chef Missy
`;

  return { subject: 'Reminder: your menu is tomorrow', text: message.trim() };
};
