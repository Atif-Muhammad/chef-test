/**
 * Privacy serializer for Dishes. The full recipe is Chef Missy's intellectual property, so clients and
 * public visitors only ever receive what they need to choose a dish:
 * - NAMES of the ingredients ticked as Key only (no quantities, units, ratios or base servings)
 * - no cooking method, and no provisional storage/freezing notes (only the verified `freezerLabel`)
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
  // Key Ingredients: only the lines the chef ticked; none ticked means none are sent
  const allIngredients = Array.isArray(dishObj.ingredients) ? dishObj.ingredients : [];
  dishObj.ingredients = allIngredients.filter((ing) => ing && ing.isKey).map((ing) => ({ name: ing.name }));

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
