const { classifyIngredient, isNotBought, DEFAULT_GROUP, NAMES_ONLY_GROUP } = require('./shoppingGroups');

/**
 * Normalizes an ingredient name using master ingredients, their configured aliases,
 * or standard singularization fallbacks (PRD § 19).
 */
function resolveCanonicalName(rawName, masterIngredients = []) {
  return resolveMaster(rawName, masterIngredients).name;
}

/** Canonical name plus the matching master ingredient (if any). */
function resolveMaster(rawName, masterIngredients = []) {
  if (!rawName) return { name: '', master: null };
  const full = rawName.trim().toLowerCase();
  // "Granulated sugar for caramel" and "... for filling" are one thing to buy: granulated sugar
  const clean = full.match(/^([^(]+?),?\s+(?:for\s.+|to serve)$/)?.[1] || full;

  // 1. Direct match or alias match against Master Ingredients
  if (Array.isArray(masterIngredients) && masterIngredients.length > 0) {
    for (const mi of masterIngredients) {
      if (mi.name.toLowerCase() === clean) return { name: mi.name, master: mi };
    }
    for (const mi of masterIngredients) {
      if (Array.isArray(mi.aliases) && mi.aliases.some((a) => a.toLowerCase() === clean)) return { name: mi.name, master: mi };
    }
    // Only the full wording is listed: keep its settings, under the plain name
    const byFull = clean !== full && masterIngredients.find((mi) => mi.name.toLowerCase() === full);
    if (byFull) return { name: clean, master: byFull };
  }

  // 2. Singularization heuristics for common kitchen ingredients
  if (clean.endsWith('oes') && clean.length > 4) return { name: clean.slice(0, -2), master: null }; // tomatoes -> tomato
  if (clean.endsWith('s') && !clean.endsWith('ss') && clean.length > 3) return { name: clean.slice(0, -1), master: null }; // onions -> onion
  return { name: clean, master: null };
}

// ---------------------------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------------------------

const MASS = { g: 1, gram: 1, grams: 1, gr: 1, kg: 1000, kilo: 1000, kilos: 1000, kilogram: 1000, kilograms: 1000 };
const VOLUME = { ml: 1, millilitre: 1, milliliter: 1, l: 1000, litre: 1000, liter: 1000, litres: 1000, liters: 1000, cl: 10, cup: 240, cups: 240 };
const SPOON = { tsp: 5, teaspoon: 5, teaspoons: 5, tbsp: 15, tablespoon: 15, tablespoons: 15, tbs: 15, dsp: 10 };
const COUNT = new Set([
  'pcs', 'pc', 'piece', 'pieces', 'whole', 'each', 'egg', 'eggs', 'small', 'medium', 'large', 'big', 'fillet', 'fillets', 'rasher', 'rashers',
  'sheet', 'sheets', 'spear', 'spears', 'ear', 'ears', 'head', 'heads', 'bulb', 'bulbs', 'lemon', 'lemons', 'lime', 'limes', 'orange', 'oranges',
  'onion', 'onions', 'pomegranate', 'pomegranates', 'stalk', 'stalks', 'leaf', 'leaves', 'scoop', 'scoops', 'bundle', 'bundles', 'ribbons',
]);
const UNMEASURED = new Set(['taste', 'serve', 'serving', 'needed', 'frying', 'grease', 'greasing', 'dust', 'dusting', 'glaze', 'lining', 'tray', 'finishing', 'garnish']);
const FILLER = new Set(['to', 'for', 'as', 'or', 'and', 'plus', 'if', 'approx', 'approximately', 'about', 'x']);
const QUALIFIERS = new Set(['heaped', 'generous', 'level', 'rounded', 'scant', 'large', 'small', 'medium', 'big', 'little', 'tiny', 'optional', 'good', 'a', 'couple', 'of', 'few', 'thumb', 'sized']);
// Descriptive units kept as their own word, singular
const SINGULAR = { cloves: 'clove', handfuls: 'handful', sprigs: 'sprig', pinches: 'pinch', bunches: 'bunch', splashes: 'splash', tins: 'tin', cans: 'tin', can: 'tin', packs: 'pack', jars: 'jar', drops: 'drop', punnets: 'punnet' };

/**
 * Reads a recipe unit such as "g", "heaped tbsp", "400g tin", "cloves" or "to taste".
 * Returns { family, factor, word, spoon } where family is mass | volume | count | word | unmeasured.
 */
function parseUnit(rawUnit) {
  let u = String(rawUnit || '').toLowerCase().trim();
  if (!u) return { family: 'count', factor: 1 };

  // "400g tin", "400 ml can": a pack of a known size
  const pack = u.match(/^(\d+(?:\.\d+)?)\s*(g|kg|ml|l)\s*(tin|can|jar|pack|bottle|carton|bag)\b/);
  if (pack) {
    const size = Number(pack[1]) * ((MASS[pack[2]] || VOLUME[pack[2]]) || 1);
    return { family: MASS[pack[2]] ? 'mass' : 'volume', factor: size };
  }

  u = u.replace(/^to\s+[\d.]+\s*/, ''); // "0.5 to 1 tbsp": the stored quantity is the lower bound
  u = u.split(/[(;,]/)[0]; // "medium (~200g)", "pc (zest": the bracket is a note, not the unit
  const words = (u.match(/[a-z]+/g) || []).filter((w) => !FILLER.has(w) || UNMEASURED.has(w));
  if (!words.length && /\bto\b|\bas\b|\bfor\b/.test(u)) return { family: 'unmeasured', factor: 0 };
  if (!words.length) return { family: 'count', factor: 1 };

  // First word that is a real unit; size words count as the unit only if nothing else follows
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (MASS[w]) return { family: 'mass', factor: MASS[w] };
    if (VOLUME[w]) return { family: 'volume', factor: VOLUME[w] };
    if (SPOON[w]) return { family: 'volume', factor: SPOON[w], spoon: true };
    if (UNMEASURED.has(w)) return { family: 'unmeasured', factor: 0 };
    if (QUALIFIERS.has(w)) {
      const rest = words.slice(i + 1).filter((x) => !QUALIFIERS.has(x));
      if (rest.length) continue;
      if (COUNT.has(w)) return { family: 'count', factor: 1 };
      return { family: 'unmeasured', factor: 0 };
    }
    if (COUNT.has(w)) return { family: 'count', factor: 1 };
    return { family: 'word', factor: 1, word: SINGULAR[w] || w };
  }
  return { family: 'count', factor: 1 };
}

// ---------------------------------------------------------------------------------------------
// Rounding (only the final amount to buy is rounded, always up so there is enough; `need` keeps the exact total)
// ---------------------------------------------------------------------------------------------

const ceilTo = (x, step) => Math.ceil(x / step - 1e-9) * step;
const tidy = (x) => Number(Number(x).toFixed(2));

function roundMetric(amount, small, big) {
  if (amount <= 0) return { quantity: 0, unit: small };
  if (amount >= 1000) return { quantity: tidy(ceilTo(amount, 50) / 1000), unit: big };
  if (amount >= 100) return { quantity: ceilTo(amount, 10), unit: small };
  if (amount >= 10) return { quantity: ceilTo(amount, 5), unit: small };
  return { quantity: Math.max(1, Math.ceil(amount - 1e-9)), unit: small };
}

// The same amounts without rounding: what the recipes need
const exactMetric = (amount, small, big) =>
  amount >= 1000 ? { quantity: Number((amount / 1000).toFixed(3)), unit: big } : { quantity: tidy(amount), unit: small };
const exactSpoons = (ml) => (ml >= 15 ? { quantity: tidy(ml / 15), unit: 'tbsp' } : { quantity: tidy(ml / 5), unit: 'tsp' });
const asText = ({ quantity, unit }) => `${quantity} ${unit}`;

function roundSpoons(ml) {
  if (ml >= 15) return { quantity: tidy(ceilTo(ml / 15, 0.5)), unit: 'tbsp' };
  return { quantity: tidy(Math.max(0.5, ceilTo(ml / 5, 0.5))), unit: 'tsp' };
}

const SPOON_LIMIT_ML = 60; // up to 4 tbsp of spoon-only measures stays in spoons

/** Weight/volume family of a master ingredient's shopping unit (weightPerUnit is in g, or ml for liquids). */
function masterMeasureFamily(master) {
  const fam = parseUnit(master?.defaultUnit || 'g').family;
  return fam === 'volume' ? 'volume' : 'mass';
}

function packBracket(master) {
  const m = String(master?.packLabel || '').match(/\(([^)]+)\)/);
  if (m) return m[1].trim();
  if (master?.packLabel) return master.packLabel.trim();
  const w = Number(master?.weightPerUnit) || 0;
  if (!w) return '';
  return `${w} ${masterMeasureFamily(master) === 'volume' ? 'ml' : 'g'}`;
}

/**
 * Turns the combined total of one ingredient into its shopping line:
 * converts to the master's shopping unit when one is set, otherwise rounds the metric amount.
 * With `exact` (Check at Home, seasonings, sauces) nothing is rounded, as these aren't bought by the gram.
 */
function finalizeLine(entry, exact) {
  const { master } = entry;
  const shoppingUnit = master?.shoppingUnit || '';
  const wpu = Number(master?.weightPerUnit) || 0;
  const measureFam = master ? masterMeasureFamily(master) : 'mass';
  const lines = [];

  // Counted items can join the weight total once the weight of one item is known (1 onion + 150 g onion)
  if (wpu > 0 && entry.count > 0) {
    entry[measureFam] += entry.count * wpu;
    entry.count = 0;
  }

  const measured = entry[measureFam];
  if (shoppingUnit && wpu > 0 && measured > 0) {
    const n = Math.max(1, Math.ceil(measured / wpu - 0.05));
    const unitWord = measureFam === 'volume' ? 'ml' : 'g';
    const packInfo = shoppingUnit === 'pcs' ? `≈${tidy(n * wpu)} ${unitWord}` : packBracket(master);
    lines.push({ quantity: n, unit: shoppingUnit, packInfo, need: asText(measureFam === 'volume' ? exactMetric(measured, 'ml', 'l') : exactMetric(measured, 'g', 'kg')) });
    entry[measureFam] = 0;
  }

  const push = (need, rounded) => lines.push({ ...(exact ? need : rounded), need: asText(need) });
  if (entry.mass > 0) push(exactMetric(entry.mass, 'g', 'kg'), roundMetric(entry.mass, 'g', 'kg'));
  if (entry.volume > 0) {
    if (entry.spoonOnly && entry.volume <= SPOON_LIMIT_ML) push(exactSpoons(entry.volume), roundSpoons(entry.volume));
    else push(exactMetric(entry.volume, 'ml', 'l'), roundMetric(entry.volume, 'ml', 'l'));
  }
  if (entry.count > 0) {
    const unit = shoppingUnit || 'pcs';
    lines.push({ quantity: Math.ceil(entry.count - 1e-9), unit, packInfo: entry.eggSize, need: asText({ quantity: tidy(entry.count), unit }) });
  }
  for (const [word, qty] of Object.entries(entry.words)) {
    if (qty > 0) push({ quantity: tidy(qty), unit: word }, { quantity: tidy(Math.max(0.5, ceilTo(qty, 0.5))), unit: word });
  }
  if (!lines.length) lines.push({ quantity: 0, unit: 'as needed' });

  return lines.map((l) => ({ packInfo: '', need: '', ...l }));
}

/**
 * Scales each dish by its own servings, combines matching ingredients in compatible units,
 * then rounds and converts the totals into shopping lines.
 *
 * `dishes` items: { ingredients: [{ name, qtyPer2, unit }], servings }.
 * Recipe quantities are stored per 2 servings, so a dish for 4 doubles.
 */
function buildShoppingList(dishes, masterIngredients = []) {
  const byIngredient = new Map();

  for (const dish of dishes) {
    if (!dish || !Array.isArray(dish.ingredients)) continue;
    const servings = Number(dish.servings) > 0 ? Number(dish.servings) : 2;
    const scale = servings / 2;

    for (const ing of dish.ingredients) {
      if (!ing || !ing.name) continue;
      if (isNotBought(ing.name)) continue;
      const { name, master } = resolveMaster(ing.name, masterIngredients);
      if (isNotBought(name)) continue;
      const key = name.toLowerCase();
      if (!byIngredient.has(key)) {
        byIngredient.set(key, {
          name: name.charAt(0).toUpperCase() + name.slice(1),
          rawName: ing.name,
          master,
          mass: 0,
          volume: 0,
          count: 0,
          words: {},
          spoonOnly: true,
          eggSize: '',
        });
      }
      const entry = byIngredient.get(key);
      const qty = Number(ing.qtyPer2) || 0;
      const unit = parseUnit(ing.unit);
      const scaled = qty * scale;

      if (unit.family === 'mass') entry.mass += scaled * unit.factor;
      else if (unit.family === 'volume') {
        entry.volume += scaled * unit.factor;
        if (!unit.spoon) entry.spoonOnly = false;
      } else if (unit.family === 'count') {
        entry.count += scaled;
        // "1 medium" egg: the size matters in the shop
        if (/\begg\b/i.test(name) && /^(small|medium|large)$/i.test(ing.unit || '')) entry.eggSize = ing.unit.toLowerCase();
      }
      else if (unit.family === 'word') entry.words[unit.word] = (entry.words[unit.word] || 0) + scaled;
      // unmeasured ("to taste"): listed, nothing to add
    }
  }

  const result = [];
  for (const entry of byIngredient.values()) {
    const { group, isPantry } = classifyIngredient(entry.name, entry.master);
    for (const line of finalizeLine(entry, isPantry || group === NAMES_ONLY_GROUP)) {
      result.push({
        name: entry.name,
        quantity: line.quantity,
        unit: line.unit,
        packInfo: line.packInfo,
        need: line.need,
        group: group || DEFAULT_GROUP,
        isPantry,
        notes: '',
      });
    }
  }
  return result;
}

/**
 * Legacy entry point: every dish scaled by the same guest count.
 */
function calculateScaledIngredients(dishesWithIngredients, guests, masterIngredients = []) {
  const servings = guests && guests > 0 ? guests : 2;
  return buildShoppingList(
    (dishesWithIngredients || []).map((d) => ({ ingredients: d?.ingredients, servings })),
    masterIngredients
  );
}

module.exports = {
  buildShoppingList,
  calculateScaledIngredients,
  resolveCanonicalName,
  resolveMaster,
  parseUnit,
};
