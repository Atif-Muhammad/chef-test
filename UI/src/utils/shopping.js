// Shopping list sections in Chef Missy's wording, the order clients see them in.
// Keep in step with backend/services/shared/shoppingGroups.js.
export const SHOPPING_GROUPS = ['Meat & Fish', 'Fruit & Veg', 'Herbs & Eggs', 'Liquids & Dry Goods', 'Tins & Packs', 'Frozen'];
export const DEFAULT_GROUP = 'Liquids & Dry Goods';
export const PANTRY_NOTE = 'Please check what you already have at home and buy only what is missing.';

export const MIN_SERVINGS = 2;
export const MAX_SERVINGS = 6;
export const SERVINGS_NOTE = `Minimum ${MIN_SERVINGS} servings per dish. For more than ${MAX_SERVINGS} servings, please contact Chef Missy.`;

const PLURAL = {
  tin: 'tins', pack: 'packs', bunch: 'bunches', clove: 'cloves', handful: 'handfuls', sprig: 'sprigs',
  pinch: 'pinches', splash: 'splashes', jar: 'jars', punnet: 'punnets',
};

/** "3 (≈450 g)", "2 tins (400 g)", "1.5 kg", "as needed" */
export function formatShoppingAmount(item) {
  if (!item) return '';
  const qty = Number(item.quantity) || 0;
  if (!qty) return item.unit || 'as needed';
  const word = qty > 1 && PLURAL[item.unit] ? PLURAL[item.unit] : item.unit;
  const unit = word && word !== 'pcs' ? ` ${word}` : '';
  return `${qty}${unit}${item.packInfo ? ` (${item.packInfo})` : ''}`;
}

/** Splits a list into [{ group, items }] in section order, plus the pantry staples on their own. */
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

/** "2 per dish" or "2–4 per dish" */
export function servingsSummary(visit) {
  const list = (visit?.dishes || []).map((d) => dishServings(d, visit));
  if (!list.length) return `${visit?.guests || MIN_SERVINGS}`;
  const min = Math.min(...list);
  const max = Math.max(...list);
  return min === max ? `${min} per dish` : `${min}–${max} per dish`;
}

/** Stand-alone wording: "2 servings per dish" or "2–4 servings per dish". */
export function servingsText(visit) {
  const s = servingsSummary(visit);
  return s.includes('per dish') ? s.replace(' per dish', ' servings per dish') : `${s} servings`;
}

/** One booking's shopping list as plain text for WhatsApp: purchase totals only, nothing per dish. */
export function shoppingListMessage({ clientName, date, bookingNumber, list }) {
  const { groups, pantry } = groupShoppingList(list);
  const line = (i) => `- ${i.name}: ${formatShoppingAmount(i)}${i.substitution ? ` (or ${i.substitution})` : ''}`;
  const blocks = groups.map((g) => `*${g.group}*\n${g.items.map(line).join('\n')}`);
  if (pantry.length) blocks.push(`*Pantry Essentials*\n${PANTRY_NOTE}\n${pantry.map(line).join('\n')}`);
  return `Hello ${clientName || ''}`.trim() + `, here is your shopping list for ${date}${bookingNumber ? ` (booking ${bookingNumber})` : ''}:\n\n${blocks.join('\n\n')}\n\nChef Missy`;
}
