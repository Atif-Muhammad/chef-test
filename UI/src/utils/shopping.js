// Shopping list sections in Chef Missy's wording (admin review v3), the order clients see them in.
// Keep in step with backend/services/shared/shoppingGroups.js.
// Clients see only names in this section (salt, spices, oils, sauces, condiments), never amounts
export const NAMES_ONLY_GROUP = 'Sauces & Condiments';
export const SHOPPING_GROUPS = [
  'Meat & Poultry', 'Fish & Seafood', 'Vegetables', 'Fruits & Herbs', 'Dairy & Eggs', 'Dry Goods', NAMES_ONLY_GROUP, 'Canned & Packaged Foods',
];
export const DEFAULT_GROUP = 'Dry Goods';
export const HOME_TITLE = 'Check at Home';
export const PANTRY_NOTE = 'Please check what you already have at home and buy only what is missing.';

export const MIN_SERVINGS = 2;
export const MAX_SERVINGS = 6;
export const SERVINGS_NOTE = `Minimum ${MIN_SERVINGS} servings per dish. For more than ${MAX_SERVINGS} servings, please contact Chef Missy.`;

const PLURAL = {
  tin: 'tins', pack: 'packs', bunch: 'bunches', clove: 'cloves', handful: 'handfuls', sprig: 'sprigs',
  pinch: 'pinches', splash: 'splashes', jar: 'jars', punnet: 'punnets',
};

/** "3 (≈450 g)", "2 tins (400 g)", "1.5 kg", "As needed" */
export function formatShoppingAmount(item) {
  if (!item) return '';
  const qty = Number(item.quantity) || 0;
  if (!qty) {
    const text = item.unit || 'as needed';
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const word = qty > 1 && PLURAL[item.unit] ? PLURAL[item.unit] : item.unit;
  const unit = word && word !== 'pcs' ? ` ${word}` : '';
  return `${qty}${unit}${item.packInfo ? ` (${item.packInfo})` : ''}`;
}

/** What the client sees beside a name: nothing for seasonings, sauces and condiments. */
export const clientAmount = (item) => (item.group === NAMES_ONLY_GROUP ? '' : formatShoppingAmount(item));

/** Splits a list into [{ group, items }] in section order, plus the Check at Home basics on their own. */
export function groupShoppingList(list = []) {
  const main = list.filter((i) => !i.isPantry);
  const pantry = list.filter((i) => i.isPantry);
  const extra = [...new Set(main.map((i) => i.group).filter((g) => g && !SHOPPING_GROUPS.includes(g)))];
  const groups = [...SHOPPING_GROUPS, ...extra]
    .map((group) => ({ group, items: main.filter((i) => (i.group || DEFAULT_GROUP) === group) }))
    .filter((g) => g.items.length > 0);
  return { groups, pantry };
}

export const clampServings = (n, fallback = MIN_SERVINGS) => {
  const v = parseInt(n, 10);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, v));
};

/** Servings of one dish on a booking; bookings from before per-dish servings use the booking's number. */
export const dishServings = (visitDish, visit) => Number(visitDish?.servings) || Number(visit?.guests) || MIN_SERVINGS;

// A batch counts as 2 servings (recipes are stored per 2), so 2, 4 or 6 = 1, 2 or 3 batches.
export const BATCH = 2;
/** "1 batch", "2 batches", "1 batch (9 muffins)" or "2 batches (9 muffins each)" */
export const batchLabel = (servings = BATCH, batchYield = '') => {
  const n = servings / BATCH;
  return `${n} ${n === 1 ? 'batch' : 'batches'}${batchYield ? ` (${batchYield}${n > 1 ? ' each' : ''})` : ''}`;
};
/** The per-dish numbers of batch dishes only: changing the servings of a whole menu leaves these alone. */
export const keepBatches = (dishes, servings = {}) =>
  Object.fromEntries(dishes.filter((d) => d.isBatch && servings[d._id]).map((d) => [d._id, servings[d._id]]));

/** "4 servings", or the batches of a dish sold as a whole batch. */
export const dishServingsLabel = (visitDish, visit) =>
  visitDish?.isBatch ? batchLabel(visitDish.servings, visitDish.batchYield) : `${dishServings(visitDish, visit)} servings`;

/** "2 per dish" or "2–4 per dish"; batch dishes don't count, unless they are all there is: "1 batch per dish" */
export function servingsSummary(visit) {
  const dishes = visit?.dishes || [];
  if (dishes.length && dishes.every((d) => d.isBatch)) {
    const n = dishes.map((d) => (d.servings || BATCH) / BATCH);
    const [min, max] = [Math.min(...n), Math.max(...n)];
    return `${min === max ? batchLabel(min * BATCH) : `${min}–${max} batches`} per dish`;
  }
  const list = dishes.filter((d) => !d.isBatch).map((d) => dishServings(d, visit));
  if (!list.length) return `${visit?.guests || MIN_SERVINGS}`;
  const min = Math.min(...list);
  const max = Math.max(...list);
  return min === max ? `${min} per dish` : `${min}–${max} per dish`;
}

/** Stand-alone wording: "2 servings per dish" or "2–4 servings per dish". */
export function servingsText(visit) {
  const s = servingsSummary(visit);
  if (s.includes('batch')) return s;
  return s.includes('per dish') ? s.replace(' per dish', ' servings per dish') : `${s} servings`;
}

/** One booking's shopping list as plain text for WhatsApp: the client's version, nothing per dish. */
export function shoppingListMessage({ clientName, date, bookingNumber, list }) {
  const { groups, pantry } = groupShoppingList(list);
  const line = (i) => `- ${i.name}${clientAmount(i) ? `: ${clientAmount(i)}` : ''}${i.substitution ? ` (or ${i.substitution})` : ''}`;
  const blocks = groups.map((g) => `*${g.group}*\n${g.items.map(line).join('\n')}`);
  if (pantry.length) blocks.push(`*${HOME_TITLE}*\n${PANTRY_NOTE}\n${pantry.map(line).join('\n')}`);
  return `Hello ${clientName || ''}`.trim() + `, here is your shopping list for ${date}${bookingNumber ? ` (booking ${bookingNumber})` : ''}:\n\n${blocks.join('\n\n')}\n\nChef Missy`;
}
