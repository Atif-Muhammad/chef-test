const env = require('../../config/env');
const { servingsSummary, servingsLabel } = require('../servings');

module.exports = ({ client, visit, dishes }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const subject = `[New Menu] ${client?.name || 'Client'} - ${visitDateFormatted}`;
  const message = `
Chef Missy,

A new menu has been submitted by ${client?.name || 'a client'} (${client?.email || 'N/A'}).

Menu Summary:
- Scheduled Date: ${visitDateFormatted}
- Time slot: ${visit.arrivalWindow || 'Unspecified'}
- Shopping: ${visit.shoppingRequested ? 'SHOPPING REQUESTED (+AED 50)' : 'Client buys the ingredients'}
- Servings: ${servingsSummary(visit)}
- Total Dishes: ${(dishes || visit.dishes || []).length}
${(dishes || []).map((d) => `  • ${d.name}${d.servings ? `, ${servingsLabel(d)}` : ''}`).join('\n')}

Review this request and confirm the appointment:
${env.CLIENT_URL}/admin/selections?visitId=${visit._id}

Private Chef Missy System
`;

  return { subject, text: message.trim() };
};
