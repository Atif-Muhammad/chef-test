/** Servings to save for a batch dish: 2, 4 or 6 = 1, 2 or 3 batches; anything else is 1 batch. */
const batchServings = (value) => ([4, 6].includes(Number(value)) ? Number(value) : 2);
const batches = (n) => `${n} ${n === '1' || n === 1 ? 'batch' : 'batches'}`;

/** One dish: "4 servings", "1 batch (9 muffins)" or "2 batches (9 muffins each)". */
function servingsLabel(d) {
  if (!d.isBatch) return `${d.servings} servings`;
  const n = batchServings(d.servings) / 2;
  return `${batches(n)}${d.batchYield ? ` (${d.batchYield}${n > 1 ? ' each' : ''})` : ''}`;
}

/** "1 batch", "2 batches" or "1-2 batches" over several batch dishes. */
function batchRange(dishes) {
  const list = dishes.map((d) => batchServings(d.servings) / 2);
  const [min, max] = [Math.min(...list), Math.max(...list)];
  return batches(min === max ? min : `${min}-${max}`);
}

/**
 * Short servings text for emails and notifications: "2 per dish", or "2-4 per dish" when dishes differ.
 * Batch dishes don't count, unless they are all there is: "1 batch per dish".
 * Visits made before per-dish servings fall back to the visit's single number.
 */
function servingsSummary(visit) {
  const dishes = visit?.dishes || [];
  if (dishes.length && dishes.every((d) => d?.isBatch)) return `${batchRange(dishes)} per dish`;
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
  if (!list.length) return `${count}, ${batchRange(dishes)}${each}`;
  const [min, max] = [Math.min(...list), Math.max(...list)];
  const batchCount = dishes.length - list.length;
  return `${count}, ${min === max ? min : `${min} to ${max}`} servings${each}${batchCount ? ` (${batchCount} as a batch)` : ''}`;
}

module.exports = { batchServings, servingsLabel, servingsSummary, menuSummary };
