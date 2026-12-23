/**
 * Privacy serializer for Dishes. The full recipe is Chef Missy's intellectual property, so clients and
 * public visitors only ever receive what they need to choose a dish:
 * - ingredient NAMES only (no quantities, units, ratios or base servings)
 * - no cooking method, and no provisional storage/freezing notes (the UI shows one shared message)
 */
const PRIVATE_FIELDS = [
  'cookingInstructions',
  'baseServings',
  'storageInstructions',
  'storageDuration',
  'reheatingInstructions',
  'freezingSuitability',
  'nutritionalHighlights',
];

function serializeDish(dish, isAdmin = false) {
  if (!dish) return null;

  const dishObj = typeof dish.toObject === 'function' ? dish.toObject() : { ...dish };

  if (isAdmin) {
    dishObj.baseServings = dishObj.baseServings || 2;
    return dishObj;
  }

  PRIVATE_FIELDS.forEach((field) => delete dishObj[field]);
  // Key Ingredients: only the lines the chef ticked; all names while she has ticked none
  const allIngredients = Array.isArray(dishObj.ingredients) ? dishObj.ingredients : [];
  const keyOnly = allIngredients.filter((ing) => ing && ing.isKey);
  dishObj.ingredients = (keyOnly.length ? keyOnly : allIngredients).map((ing) => ({ name: ing.name }));

  return dishObj;
}

function serializeDishes(dishes, isAdmin = false) {
  if (!Array.isArray(dishes)) return [];
  return dishes.map((dish) => serializeDish(dish, isAdmin));
}

module.exports = {
  serializeDish,
  serializeDishes,
};
