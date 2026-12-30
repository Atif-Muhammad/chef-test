const env = require('../../config/env');
const { servingsSummary, servingsLabel } = require('../servings');

module.exports = ({ user, visit, dishes }) => {
  const dishList = (dishes || []).map((d) => `- ${d.name} (${d.course || 'main'})${d.servings ? `, ${servingsLabel(d)}` : ''}`).join('\n');
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const subject = 'Private Chef Missy - Menu Submitted (Pending Approval)';
  const message = `
Hello ${user.name},

Thank you for selecting your dishes! Chef Missy will personally review your menu and any special requests before confirming your selection.

Date: ${visitDateFormatted}
Servings: ${servingsSummary(visit)}

Status: Pending Approval

Selected Dishes (${(dishes || []).length}/7):
${dishList}

Special Requests: ${visit.specialRequests || visit.notes || 'None'}
Shopping: ${visit.shoppingRequested ? 'Chef Missy will shop for you (+AED 50)' : 'You will buy the ingredients yourself'}

What happens next?
1. Your menu and special requests will be reviewed.
2. We'll contact you if any adjustments are needed.
3. Your menu will be confirmed once approved by Chef Missy.
4. You'll receive a shopping list once your menu is confirmed.
5. Your meals will be freshly prepared on your chosen date.

Warm regards,
Private Chef Missy
`;

  return { subject, text: message.trim() };
};
