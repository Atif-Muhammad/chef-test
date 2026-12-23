// Email alerts to Chef Missy. Each links straight to the booking or client profile in admin.
const env = require('../../config/env');
const { servingsSummary } = require('../servings');

const longDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const bookingLink = (visit) => `${env.CLIENT_URL}/admin/selections?visitId=${visit._id}`;
const clientLink = (client) => `${env.CLIENT_URL}/admin/clients/${client?._id || client?.id}`;
const who = (client) => `${client?.name || 'A client'}${client?.email ? ` (${client.email})` : ''}`;
const list = (items) => (items.length ? items.map((i) => `  • ${i}`).join('\n') : '  • none');

/** A client re-submitted a menu they had already sent (different dishes or servings). */
function menuChanged({ client, visit, dishes, changes }) {
  return {
    subject: `[Menu Changed] ${client?.name || 'Client'} - ${longDate(visit.visitDate)}`,
    text: `
Chef Missy,

${who(client)} changed their menu for ${longDate(visit.visitDate)} (${visit.arrivalWindow || 'time slot to be confirmed'}).
It is back to Pending Review.

What changed:
${list(changes)}

Menu now (${servingsSummary(visit)}):
${list((dishes || []).map((d) => `${d.name}${d.servings ? ` × ${d.servings}` : ''}`))}
Shopping: ${visit.shoppingRequested ? 'SHOPPING REQUESTED (+AED 50)' : 'Client buys the ingredients'}
Special requests: ${visit.specialRequests || visit.notes || 'None'}

Open the booking:
${bookingLink(visit)}

Private Chef Missy System
`.trim(),
  };
}

/** "Request a change" message on a submitted menu. */
function changeRequest({ client, visit, message }) {
  return {
    subject: `[Change Request] ${client?.name || 'Client'} - ${longDate(visit.visitDate)}`,
    text: `
Chef Missy,

${who(client)} asked to change their menu for ${longDate(visit.visitDate)}:

"${message}"

Open the booking to reply or update the menu:
${bookingLink(visit)}

Private Chef Missy System
`.trim(),
  };
}

/** The client asked to move their booking to another date. */
function dateRequest({ client, visit, request }) {
  return {
    subject: `[New Date Requested] ${client?.name || 'Client'} - ${longDate(request.preferredDate)}`,
    text: `
Chef Missy,

${who(client)} would like to move their booking.

Now: ${longDate(visit.visitDate)} (${visit.arrivalWindow || 'time slot to be confirmed'})
Asks for: ${longDate(request.preferredDate)} (${request.preferredSlot})
${request.message ? `Note: "${request.message}"\n` : ''}
The current date stays reserved until you decide. Accept or decline here:
${bookingLink(visit)}

Private Chef Missy System
`.trim(),
  };
}

/** The client added, removed or edited allergies or dietary preferences on their profile. */
function dietaryUpdate({ client, allergies, preferences }) {
  const block = (title, diff, now) =>
    diff
      ? `${title}
  Added: ${diff.added.length ? diff.added.join(', ') : 'none'}
  Removed: ${diff.removed.length ? diff.removed.join(', ') : 'none'}
  Now: ${now.length ? now.join(', ') : 'none'}`
      : '';
  return {
    subject: `[Allergy Update] ${client?.name || 'Client'}`,
    text: `
Chef Missy,

${who(client)} updated their dietary requirements.

${[block('Allergies', allergies, client.allergies || []), block('Dietary preferences', preferences, client.dietaryPreferences || [])].filter(Boolean).join('\n\n')}

Please check upcoming menus for this family. Open the client profile:
${clientLink(client)}

Private Chef Missy System
`.trim(),
  };
}

module.exports = { menuChanged, changeRequest, dateRequest, dietaryUpdate };
