// Shared wording of the day-before reminder (in-app alert and email)
const SLOT_START = { morning: '10:00 AM', afternoon: '3:00 PM' };

/** Start of "Morning" / "Afternoon", or of a time the chef set such as "11:30 AM – 2:00 PM". */
function startTime(arrivalWindow) {
  const text = String(arrivalWindow || '').trim();
  const slot = SLOT_START[text.toLowerCase()];
  return slot || (/^\d/.test(text) ? text.split(/\s*[–-]\s*/)[0] : '');
}

function reminderText(visit) {
  const date = new Date(visit.visitDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const start = startTime(visit.arrivalWindow);
  const groceries = visit.shoppingRequested
    ? 'Chef Missy will bring the groceries.'
    : visit.shoppingListShared
    ? 'Please have the ingredients on your shopping list ready.'
    : '';
  return { when: `tomorrow, ${date}${start ? `, from ${start} (Dubai time)` : ''}`, groceries };
}

module.exports = { startTime, reminderText };
