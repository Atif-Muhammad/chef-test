// Change and cancellation policy: requests need at least 24 hours' notice before the visit slot starts
// (Dubai time, same slot starts as the 48-hour booking rule). Mirrors UI/src/utils/visitPolicy.js.
const { slotFromWindow } = require('./bookingWindow');

const SLOT_START_HOUR_DUBAI = { Morning: 10, Afternoon: 15 };
const DUBAI_UTC_OFFSET = 4;
const NOTICE_HOURS = 24;

function slotStart(visit) {
  const d = new Date(visit.visitDate);
  const slot = slotFromWindow(visit.arrivalWindow);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), SLOT_START_HOUR_DUBAI[slot] - DUBAI_UTC_OFFSET);
}

const withinNotice = (visit, now = Date.now()) => slotStart(visit) - now < NOTICE_HOURS * 3600 * 1000;

const POLICY_TEXT =
  'Changes and cancellations need at least 24 hours\u2019 notice before your menu date. Within 24 hours, please contact Chef Missy directly.';

module.exports = { withinNotice, NOTICE_HOURS, POLICY_TEXT };
