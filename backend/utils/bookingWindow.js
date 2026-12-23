// 48-hour booking rule, per time slot, in Dubai time (UTC+4, no daylight saving). Mirrors
// UI/src/utils/bookingWindow.js. Slot starts confirmed by Chef Missy: Morning 10:00, Afternoon 15:00.
// A slot can be booked only if it starts at least 48 hours from now (exactly 48 hours is allowed).
const SLOT_START_HOUR_DUBAI = { Morning: 10, Afternoon: 15 };
const DUBAI_UTC_OFFSET = 4;
const MIN_HOURS = 48;

// "Morning" / "Afternoon", or a clock range Chef Missy set such as "4:00 PM – 5:00 PM" (from 12:00 = Afternoon)
function slotFromWindow(arrivalWindow) {
  const text = String(arrivalWindow || '').toLowerCase();
  if (text.includes('afternoon')) return 'Afternoon';
  const clock = text.match(/^\s*(\d{1,2})(?::\d{2})?\s*(am|pm)?/);
  if (!clock) return 'Morning';
  const hour = (Number(clock[1]) % 12) + (clock[2] === 'pm' || (!clock[2] && Number(clock[1]) >= 12) ? 12 : 0);
  return hour >= 12 ? 'Afternoon' : 'Morning';
}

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

module.exports = { isSlotBookable, slotFromWindow };
