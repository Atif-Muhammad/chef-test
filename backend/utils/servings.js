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

module.exports = { servingsSummary };
