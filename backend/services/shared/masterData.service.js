const Ingredient = require('../../models/shared/Ingredient');
const Allergy = require('../../models/shared/Allergy');
const { allergenId } = require('../../utils/allergens');

const slugify = (s) => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// "Garlic, minced" / "Onion (roughly sliced)" -> "Garlic" / "Onion": the master ingredient is the base
// item to buy; the full recipe wording is kept on the dish and stored as an alias for shopping lists.
const baseIngredientName = (name) => String(name).split(/[,(]/)[0].trim() || String(name).trim();

/**
 * Makes sure every ingredient and allergen used by `dishes` exists in the admin master lists
 * (Manage Ingredients / Manage Allergens), matching existing entries case-insensitively instead of
 * creating near-duplicates. Returns the dishes with allergen names spelled as in the master list,
 * so client allergy checks match exactly.
 */
async function syncMasterData(dishes) {
  // ---- Ingredients: one master per base name, recipe wordings as aliases, most used unit as default
  const masters = await Ingredient.find();
  const byKey = new Map();
  for (const m of masters) {
    byKey.set(m.name.toLowerCase(), m);
    (m.aliases || []).forEach((a) => byKey.set(a.toLowerCase(), m));
  }

  const pending = new Map(); // base key -> { name, aliases:Set, units:Map }
  const aliasAdded = new Set(); // existing masters that gained a new recipe wording
  for (const dish of dishes) {
    for (const ing of dish.ingredients || []) {
      if (!ing?.name) continue;
      const full = String(ing.name).trim();
      const base = baseIngredientName(full);
      const existing = byKey.get(full.toLowerCase()) || byKey.get(base.toLowerCase());
      if (existing) {
        if (full.toLowerCase() !== existing.name.toLowerCase() && !byKey.has(full.toLowerCase())) {
          existing.aliases.push(full);
          byKey.set(full.toLowerCase(), existing);
          aliasAdded.add(existing);
        }
        continue;
      }
      const key = base.toLowerCase();
      if (!pending.has(key)) pending.set(key, { name: base, aliases: new Set(), units: new Map() });
      const entry = pending.get(key);
      if (full.toLowerCase() !== key) entry.aliases.add(full);
      if (ing.unit) entry.units.set(ing.unit, (entry.units.get(ing.unit) || 0) + 1);
    }
  }

  const newIngredients = [...pending.values()].map((p) => ({
    name: p.name,
    aliases: [...p.aliases],
    defaultUnit: [...p.units.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'g',
    category: 'Pantry', // not set: the shopping section is guessed from the name
  }));
  if (newIngredients.length) await Ingredient.insertMany(newIngredients, { ordered: false });
  const aliasUpdates = [...aliasAdded];
  await Promise.all(aliasUpdates.map((m) => Ingredient.updateOne({ _id: m._id }, { $set: { aliases: [...m.aliases] } })));

  // ---- Allergens: match by name (Soy = Soya), create missing ones, reuse the master spelling on dishes
  const allergenSlug = (name) => slugify(allergenId(name));
  const allergyBySlug = new Map((await Allergy.find()).flatMap((a) => [[a.slug, a.name], [allergenSlug(a.name), a.name]]));
  const newAllergens = [];
  for (const dish of dishes) {
    for (const name of dish.allergens || []) {
      const slug = allergenSlug(name);
      if (slug && !allergyBySlug.has(slug)) {
        allergyBySlug.set(slug, String(name).trim());
        newAllergens.push({ name: String(name).trim(), slug });
      }
    }
  }
  if (newAllergens.length) await Allergy.insertMany(newAllergens, { ordered: false });

  const normalized = dishes.map((dish) => ({
    ...dish,
    allergens: [...new Set((dish.allergens || []).map((a) => allergyBySlug.get(allergenSlug(a)) || a))],
  }));

  return {
    dishes: normalized,
    ingredientsCreated: newIngredients.length,
    ingredientAliasesAdded: aliasUpdates.length,
    allergensCreated: newAllergens.length,
  };
}

module.exports = { syncMasterData, baseIngredientName };
