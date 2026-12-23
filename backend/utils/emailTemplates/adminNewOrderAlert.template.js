const env = require('../../config/env');

module.exports = ({ client, visit, dishes }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const subject = `[New Order] ${client?.name || 'Client'} - ${visitDateFormatted}`;
  const message = `
Chef Missy,

A new menu has been submitted by ${client?.name || 'a client'} (${client?.email || 'N/A'}).

Order Summary:
- Scheduled Date: ${visitDateFormatted}
- Time slot: ${visit.arrivalWindow || 'Unspecified'}
- Servings: ${visit.guests || 2}
- Total Dishes: ${(dishes || visit.dishes || []).length}

Review this request and confirm the appointment:
${env.CLIENT_URL}/admin/selections?visitId=${visit._id}

Private Chef Missy System
`;

  return { subject, text: message.trim() };
};
