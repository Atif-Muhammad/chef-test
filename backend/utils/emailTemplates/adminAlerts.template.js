// Email alerts to Chef Missy. Each links straight to the booking or client profile in admin.
const env = require('../../config/env');
const { servingsSummary, servingsLabel } = require('../servings');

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
It is back to Pending Approval.

What changed:
${list(changes)}

Menu now (${servingsSummary(visit)}):
${list((dishes || []).map((d) => `${d.name}${d.servings ? `, ${servingsLabel(d)}` : ''}`))}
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

/** The client added, removed or edited allergies, dietary preferences or special requests on their profile. */
function dietaryUpdate({ client, allergies, preferences, requestsChanged }) {
  const block = (title, diff, now) =>
    diff
      ? `${title}
  Added: ${diff.added.length ? diff.added.join(', ') : 'none'}
  Removed: ${diff.removed.length ? diff.removed.join(', ') : 'none'}
  Now: ${now.length ? now.join(', ') : 'none'}`
      : '';
  return {
    subject: `[${allergies ? 'Allergy Update' : preferences ? 'Dietary Update' : 'Special Request Update'}] ${client?.name || 'Client'}`,
    text: `
Chef Missy,

${who(client)} updated their profile.

${[block('Allergies', allergies, client.allergies || []), block('Dietary preferences', preferences, client.dietaryPreferences || []), requestsChanged ? `Special requests\n  Now: ${client.specialRequests || 'none'}` : ''].filter(Boolean).join('\n\n')}

Please check upcoming menus for this family. Open the client profile:
${clientLink(client)}

Private Chef Missy System
`.trim(),
  };
}

module.exports = { menuChanged, changeRequest, dietaryUpdate };
