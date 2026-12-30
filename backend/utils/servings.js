/** One dish: "4 servings", or "1 batch" for a dish sold as a whole batch. */
const servingsLabel = (d) => (d.isBatch ? '1 batch' : `${d.servings} servings`);

/**
 * Short servings text for emails and notifications: "2 per dish", or "2-4 per dish" when dishes differ.
 * Batch dishes don't count, unless they are all there is: "1 batch per dish".
 * Visits made before per-dish servings fall back to the visit's single number.
 */
function servingsSummary(visit) {
  const dishes = visit?.dishes || [];
  if (dishes.length && dishes.every((d) => d?.isBatch)) return '1 batch per dish';
  const list = dishes.filter((d) => !d?.isBatch).map((d) => Number(d?.servings)).filter((n) => n > 0);
  if (!list.length) return `${visit?.guests || 2}`;
  const min = Math.min(...list);
  const max = Math.max(...list);
  return min === max ? `${min} per dish` : `${min}-${max} per dish`;
}

/** For alerts: "5 dishes, 2 servings each", "5 dishes, 2 to 6 servings each (1 as a batch)" or "1 dish, 1 batch". */
function menuSummary(visit) {
  const dishes = visit?.dishes || [];
  const count = dishes.length === 1 ? '1 dish' : `${dishes.length} dishes`;
  const each = dishes.length === 1 ? '' : ' each';
  const list = dishes.filter((d) => !d?.isBatch).map((d) => Number(d?.servings) || Number(visit.guests) || 2);
  if (!list.length) return `${count}, 1 batch${each}`;
  const [min, max] = [Math.min(...list), Math.max(...list)];
  const batches = dishes.length - list.length;
  return `${count}, ${min === max ? min : `${min} to ${max}`} servings${each}${batches ? ` (${batches} as a batch)` : ''}`;
}

module.exports = { servingsLabel, servingsSummary, menuSummary };
