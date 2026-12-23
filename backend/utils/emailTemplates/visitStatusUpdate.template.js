const env = require('../../config/env');
const { servingsSummary } = require('../servings');

module.exports = ({ user, visit, updateType, request }) => {
  let subject = 'Private Chef Missy - Appointment Update';
  let message = '';

  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (updateType === 'confirmed') {
    subject = 'Your menu is confirmed';
    message = `
Hello ${user.name},

Chef Missy has reviewed and confirmed your menu.

--- Your Booking ---
Date: ${visitDateFormatted}
Time slot: ${visit.arrivalWindow || 'To be confirmed by Chef Missy'}
Servings: ${servingsSummary(visit)}

${visit.chefNotes ? `Notes from Chef Missy:\n"${visit.chefNotes}"\n` : ''}
Your shopping list will be available in your account once it is ready.

View your menu:
${env.CLIENT_URL}/visits/${visit._id}

Warm regards,
Private Chef Missy
`;
  } else if (updateType === 'ready') {
    subject = 'Your meals have been prepared';
    message = `
Hello ${user.name},

Chef Missy has prepared your meals for ${visitDateFormatted}.

${visit.chefNotes ? `Notes from Chef Missy:\n"${visit.chefNotes}"\n` : ''}
Storage and reheating guidance will be provided for each dish. Feel free to ask Chef Missy anytime.

View your menu:
${env.CLIENT_URL}/visits/${visit._id}

Warm regards,
Private Chef Missy
`;
  } else if (updateType === 'cancelled') {
    subject = 'Private Chef Missy - Menu Cancelled';
    message = `
Hello ${user.name},

Your menu for ${visitDateFormatted} has been cancelled.

${visit.cancellationReason ? `Reason:\n"${visit.cancellationReason}"\n` : ''}
If you have any questions or would like to choose another date, please get in touch with Chef Missy.

Plan a new menu:
${env.CLIENT_URL}/cart

Warm regards,
Private Chef Missy
`;
  } else if (updateType === 'rescheduled') {
    const hasMenu = (visit.dishes || []).length > 0;
    subject = `Private Chef Missy - Your reservation is now ${visitDateFormatted}`;
    message = `
Hello ${user.name},

Chef Missy has changed the date or time of your reservation.

Date: ${visitDateFormatted}
Time slot: ${visit.arrivalWindow || 'To be confirmed by Chef Missy'}

${hasMenu ? 'Your menu stays the same. View it here:' : 'Choose your dishes here:'}
${env.CLIENT_URL}${hasMenu ? `/visits/${visit._id}` : `/cart?visitId=${visit._id}`}

If this doesn't suit you, please contact Chef Missy.

Warm regards,
Private Chef Missy
`;
  } else if (updateType === 'dateDeclined') {
    const asked = new Date(request.preferredDate).toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    subject = `Private Chef Missy - Your reservation stays on ${visitDateFormatted}`;
    message = `
Hello ${user.name},

Unfortunately Chef Missy isn't available on ${asked}, so your reservation stays on ${visitDateFormatted} (${visit.arrivalWindow || 'time to be confirmed'}).
${request.reply ? `\nNote from Chef Missy:\n"${request.reply}"\n` : ''}
If this doesn't suit you, please contact Chef Missy or ask for another date in your account:
${env.CLIENT_URL}${(visit.dishes || []).length ? `/visits/${visit._id}` : `/cart?visitId=${visit._id}`}

Warm regards,
Private Chef Missy
`;
  } else if (updateType === 'completed') {
    subject = 'Thank you for choosing Private Chef Missy';
    message = `
Hello ${user.name},

Thank you for your menu on ${visitDateFormatted}. It was a pleasure cooking for your family!

You can review past menus and save your favourite dishes for next time at:
${env.CLIENT_URL}/history

Warm regards,
Private Chef Missy
`;
  } else {
    subject = `Private Chef Missy - Menu Status: ${updateType}`;
    message = `
Hello ${user.name},

The status of your menu for ${visitDateFormatted} has been updated to "${updateType}".

View your menu:
${env.CLIENT_URL}/visits/${visit._id}

Warm regards,
Private Chef Missy
`;
  }

  return { subject, text: message.trim() };
};
