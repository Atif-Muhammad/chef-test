// Change and cancellation policy (mirrors backend/utils/visitPolicy.js): requests need at least 24 hours'
// notice before the visit slot starts, in Dubai time (Morning 10:00, Afternoon 15:00).
import { slotOf } from './bookingWindow';

const SLOT_START_HOUR_DUBAI = { Morning: 10, Afternoon: 15 };
const DUBAI_UTC_OFFSET = 4;
export const NOTICE_HOURS = 24;

export function slotStart(visit) {
  const d = new Date(visit.visitDate);
  const slot = slotOf(visit.arrivalWindow);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), SLOT_START_HOUR_DUBAI[slot] - DUBAI_UTC_OFFSET);
}

export const withinNotice = (visit, now = Date.now()) => slotStart(visit) - now < NOTICE_HOURS * 3600 * 1000;

export const POLICY_TEXT =
  'Changes and cancellations need at least 24 hours\u2019 notice before your menu date. Within 24 hours, please contact Chef Missy directly.';
