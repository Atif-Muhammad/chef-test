/**
 * Short servings text for emails and notifications: "2 per dish", or "2-4 per dish" when dishes differ.
 * Visits made before per-dish servings fall back to the visit's single number.
 */
function servingsSummary(visit) {
  const list = (visit?.dishes || []).map((d) => Number(d?.servings)).filter((n) => n > 0);
  if (!list.length) return `${visit?.guests || 2}`;
  const min = Math.min(...list);
  const max = Math.max(...list);
  return min === max ? `${min} per dish` : `${min}-${max} per dish`;
}

/** For alerts: "5 dishes, 2 servings each", "5 dishes, 2 to 6 servings each" or "1 dish, 2 servings". */
function menuSummary(visit) {
  const list = (visit?.dishes || []).map((d) => Number(d?.servings) || Number(visit.guests) || 2);
  const [min, max] = [Math.min(...list), Math.max(...list)];
  if (list.length === 1) return `1 dish, ${min} servings`;
  return `${list.length} dishes, ${min === max ? min : `${min} to ${max}`} servings each`;
}

module.exports = { servingsSummary, menuSummary };
