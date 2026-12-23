/**
 * Whether the client's menu for this booking is already submitted (mirrors backend/utils/menuState.js).
 * A reservation Chef Missy pre-filled with dishes still waits for the client, unless she has confirmed it.
 */
export const isMenuSubmitted = (visit) =>
  Boolean(visit && (visit.dishes || []).length > 0 && (visit.submittedAt || visit.status !== 'pending' || !visit.scheduledByAdmin));
