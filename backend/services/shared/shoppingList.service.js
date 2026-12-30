const Dish = require('../../models/shared/Dish');
const Ingredient = require('../../models/shared/Ingredient');
const { buildShoppingList, resolveMaster } = require('./servingCalc.service');
const { classifyIngredient, withCurrentGroups, DEFAULT_GROUP } = require('./shoppingGroups');

const MIN_SERVINGS = 2;
const MAX_SERVINGS = 6;

/** Servings for one dish, kept within 2-6 (default 2). */
function clampServings(value, fallback = MIN_SERVINGS) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, n));
}

const idOf = (vd) => {
  const raw = vd && typeof vd === 'object' && vd.dishId !== undefined ? vd.dishId : vd;
  return (raw && raw._id ? raw._id : raw).toString();
};

/**
 * Produces an isolated shopping list snapshot for a visit (PRD § 18, 19).
 *
 * `visitDishes`: [{ dishId, servings, adjustedIngredients }] - each dish is scaled by its own servings.
 * Family-specific adjustedIngredients (substitutions / exclusions / custom quantities per 2 servings)
 * replace the dish's recipe for this visit only; master recipes are never touched.
 *
 * Legacy call: (dishIds, guests) scales every dish by the same number.
 */
async function generateShoppingListForVisit(visitDishes, legacyGuests) {
  if (!Array.isArray(visitDishes) || visitDishes.length === 0) return [];

  const items = visitDishes.map((vd) =>
    vd && typeof vd === 'object' && vd.dishId !== undefined
      ? vd
      : { dishId: vd, servings: legacyGuests }
  );

  const [dishes, masterIngredients] = await Promise.all([
    Dish.find({ _id: { $in: items.map(idOf) } }).lean(),
    Ingredient.find().lean(),
  ]);
  const dishMap = new Map(dishes.map((d) => [d._id.toString(), d]));

  const scaledDishes = [];
  for (const vd of items) {
    const dish = dishMap.get(idOf(vd));
    if (!dish) continue;
    let ingredients = dish.ingredients || [];
    if (Array.isArray(vd.adjustedIngredients) && vd.adjustedIngredients.length > 0) {
      ingredients = vd.adjustedIngredients
        .filter((ing) => !ing.exclusion)
        .map((ing) => ({
          name: ing.substitution ? ing.substitution : ing.name,
          qtyPer2: ing.qty !== undefined && ing.qty !== null ? ing.qty : 1,
          unit: ing.unit || '',
        }));
    }
    const servings = Number(vd.servings) > 0 ? Number(vd.servings) : MIN_SERVINGS;
    scaledDishes.push({ ingredients, servings });
  }

  return buildShoppingList(scaledDishes, masterIngredients);
}

const lineKey = (item) => `${String(item.name || '').toLowerCase().trim()}:::${String(item.unit || '').toLowerCase().trim()}`;
const nameKey = (item) => String(item.name || '').toLowerCase().trim();

/**
 * Puts a freshly calculated list together with the chef's saved edits for the same visit:
 * - lines she edited (adminAdjustment) keep her amount, unit and bracket text
 * - substitutions and notes carry over by ingredient name
 * - lines she added herself that the recipes do not produce are kept
 */
function mergeWithChefEdits(freshList, existingList = []) {
  const existingByLine = new Map();
  const existingByName = new Map();
  const existing = withCurrentGroups(existingList);
  for (const plain of existing) {
    existingByLine.set(lineKey(plain), plain);
    if (!existingByName.has(nameKey(plain))) existingByName.set(nameKey(plain), plain);
  }

  const used = new Set();
  const merged = freshList.map((item) => {
    const match = existingByLine.get(lineKey(item)) || existingByName.get(nameKey(item));
    if (!match) return item;
    used.add(match);
    const out = { ...item, substitution: match.substitution || '', notes: match.notes || '' };
    if (match.adminAdjustment) {
      Object.assign(out, {
        quantity: match.quantity,
        unit: match.unit,
        packInfo: match.packInfo || '',
        group: match.group || item.group,
        isPantry: typeof match.isPantry === 'boolean' ? match.isPantry : item.isPantry,
        adminAdjustment: true,
        needsCheck: Boolean(match.needsCheck),
      });
    }
    return out;
  });

  for (const plain of existing) {
    if (plain.adminAdjustment && !used.has(plain) && !merged.some((m) => lineKey(m) === lineKey(plain))) {
      const { _id, ...rest } = plain;
      merged.push(rest);
    }
  }
  return merged;
}

/**
 * New list after a menu change, keeping the chef's own list edits. A line she edited by hand is marked
 * `needsCheck` when the recipes now give a different amount for it than before, or no longer use it.
 */
async function rebuildShoppingList(dishesBefore, dishesAfter, existingList = []) {
  const [before, after] = await Promise.all([
    generateShoppingListForVisit(dishesBefore),
    generateShoppingListForVisit(dishesAfter),
  ]);
  const amounts = (list) => {
    const map = new Map();
    list.forEach((i) => map.set(nameKey(i), `${map.get(nameKey(i)) || ''}|${i.quantity} ${i.unit}`));
    return map;
  };
  const was = amounts(before);
  const now = amounts(after);
  return mergeWithChefEdits(after, existingList).map((line) =>
    line.adminAdjustment && was.get(nameKey(line)) !== now.get(nameKey(line)) ? { ...line, needsCheck: true } : line
  );
}

/**
 * Combines shopping lists from multiple visits into a unified list (chef only).
 * Aggregates identical ingredients by canonical name and unit.
 */
async function combineMultipleVisitShoppingLists(visits) {
  const masterIngredients = await Ingredient.find().lean();
  const aggregated = new Map();

  for (const visit of visits) {
    if (!visit || !Array.isArray(visit.shoppingList)) continue;

    // shortcut: adds up each booking's amounts to buy (already rounded per booking), so it can be a few grams over; add up `need` if she wants it exact
    for (const item of withCurrentGroups(visit.shoppingList)) {
      if (!item.name || typeof item.quantity !== 'number') continue;

      const { name: canonicalName, master } = resolveMaster(item.name, masterIngredients);
      const normUnit = (item.unit || '').trim().toLowerCase();
      const key = `${canonicalName.toLowerCase()}:::${normUnit}`;

      if (aggregated.has(key)) {
        const existing = aggregated.get(key);
        existing.quantity = Number((existing.quantity + item.quantity).toFixed(2));
        if (item.substitution && !existing.substitution.includes(item.substitution)) {
          existing.substitution = existing.substitution
            ? `${existing.substitution}, ${item.substitution}`
            : item.substitution;
        }
      } else {
        const displayName = canonicalName.charAt(0).toUpperCase() + canonicalName.slice(1);
        const guessed = classifyIngredient(displayName, master);
        aggregated.set(key, {
          name: displayName,
          quantity: item.quantity,
          unit: item.unit ? item.unit.trim() : '',
          packInfo: normUnit === 'pcs' ? '' : item.packInfo || '',
          group: item.group || guessed.group || DEFAULT_GROUP,
          isPantry: typeof item.isPantry === 'boolean' ? item.isPantry : guessed.isPantry,
          substitution: item.substitution || '',
          notes: item.notes || '',
        });
      }
    }
  }

  return Array.from(aggregated.values());
}

module.exports = {
  generateShoppingListForVisit,
  combineMultipleVisitShoppingLists,
  mergeWithChefEdits,
  rebuildShoppingList,
  clampServings,
  MIN_SERVINGS,
  MAX_SERVINGS,
};
