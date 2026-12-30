// 48-hour booking rule, per time slot, in Dubai time (UTC+4, no daylight saving).
// Slot start times confirmed by Chef Missy: Morning from 10:00, Afternoon from 15:00.
// A slot can be chosen only if it starts at least 48 hours from now (exactly 48 hours is allowed).
// Keep in sync with backend/utils/bookingWindow.js.
export const SLOT_START_HOUR_DUBAI = { Morning: 10, Afternoon: 15 };
export const SLOT_LABEL = { Morning: 'From 10:00 AM', Afternoon: 'From 3:00 PM' };
/** Arrival window in clock times (24h) for each slot, used on the chef's side. */
export const SLOT_TIMES = { Morning: ['10:00', '13:00'], Afternoon: ['15:00', '17:00'] };
const DUBAI_UTC_OFFSET = 4;
const MIN_HOURS = 48;

export function slotStartMs(dateStr, slot) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return Date.UTC(y, m - 1, d, (SLOT_START_HOUR_DUBAI[slot] ?? SLOT_START_HOUR_DUBAI.Morning) - DUBAI_UTC_OFFSET);
}

export function isSlotBookable(dateStr, slot, now = Date.now()) {
  if (!dateStr) return false;
  return slotStartMs(dateStr, slot) - now >= MIN_HOURS * 3600 * 1000;
}

// Earliest date (YYYY-MM-DD, Dubai calendar) that still has at least one bookable slot
export function earliestBookableDate(now = Date.now()) {
  const t = new Date(now + DUBAI_UTC_OFFSET * 3600 * 1000);
  for (let i = 0; i < 5; i += 1) {
    const str = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + i)).toISOString().slice(0, 10);
    if (Object.keys(SLOT_START_HOUR_DUBAI).some((slot) => isSlotBookable(str, slot, now))) return str;
  }
  return null;
}

/** "Morning" / "Afternoon", or a clock range Chef Missy set such as "4:00 PM – 5:00 PM" (mirrors the backend). */
export function slotOf(arrivalWindow) {
  const text = String(arrivalWindow || '').toLowerCase();
  if (text.includes('afternoon')) return 'Afternoon';
  const clock = text.match(/^\s*(\d{1,2})(?::\d{2})?\s*(am|pm)?/);
  if (!clock) return 'Morning';
  const hour = (Number(clock[1]) % 12) + (clock[2] === 'pm' || (!clock[2] && Number(clock[1]) >= 12) ? 12 : 0);
  return hour >= 12 ? 'Afternoon' : 'Morning';
}
