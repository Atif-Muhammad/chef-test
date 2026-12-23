const env = require('../../config/env');

module.exports = ({ user, visit, updateType }) => {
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
Servings: ${visit.guests}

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
