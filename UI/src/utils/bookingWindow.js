// 48-hour booking rule, per time slot, in Dubai time (UTC+4, no daylight saving).
// Slot start times confirmed by Chef Missy: Morning from 10:00, Afternoon from 15:00.
// A slot can be chosen only if it starts at least 48 hours from now (exactly 48 hours is allowed).
// Keep in sync with backend/utils/bookingWindow.js.
export const SLOT_START_HOUR_DUBAI = { Morning: 10, Afternoon: 15 };
export const SLOT_LABEL = { Morning: 'From 10:00 AM', Afternoon: 'From 3:00 PM' };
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
