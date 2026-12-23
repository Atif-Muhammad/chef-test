// 48-hour booking rule, per time slot, in Dubai time (UTC+4, no daylight saving). Mirrors
// UI/src/utils/bookingWindow.js. Slot starts confirmed by Chef Missy: Morning 10:00, Afternoon 15:00.
// A slot can be booked only if it starts at least 48 hours from now (exactly 48 hours is allowed).
const SLOT_START_HOUR_DUBAI = { Morning: 10, Afternoon: 15 };
const DUBAI_UTC_OFFSET = 4;
const MIN_HOURS = 48;

const slotFromWindow = (arrivalWindow) =>
  String(arrivalWindow || '').toLowerCase().includes('afternoon') ? 'Afternoon' : 'Morning';

// visitDate: Date or 'YYYY-MM-DD' (calendar date of the booking)
function isSlotBookable(visitDate, arrivalWindow, now = Date.now()) {
  const d = new Date(visitDate);
  const start = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    SLOT_START_HOUR_DUBAI[slotFromWindow(arrivalWindow)] - DUBAI_UTC_OFFSET
  );
  return start - now >= MIN_HOURS * 3600 * 1000;
}

module.exports = { isSlotBookable };
