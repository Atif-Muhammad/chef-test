const { servingsSummary } = require('../servings');

module.exports = ({ user, visit }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const subject = 'Reminder: your menu is coming up in 48 hours';
  const message = `
Hello ${user.name},

This is a friendly reminder that Chef Missy will prepare your menu in 48 hours, on ${visitDateFormatted}.

Servings: ${servingsSummary(visit)}

If you have any last-minute updates or questions, please let us know.

Warm regards,
Private Chef Missy
`;

  return { subject, text: message.trim() };
};
