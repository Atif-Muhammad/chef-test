const { courseCategoryResolver } = require('./courseCategory.service');
const { syncMasterData } = require('./masterData.service');

const SPICE_LEVELS = ['none', 'mild', 'spicy']; // client's scale; anything else imports as none
const Dish = require('../../models/shared/Dish');

/**
 * Parses raw ingredient string like "Salmon: 2: pcs; Butter: 30: g"
 */
function parseIngredientsString(str) {
  if (!str || typeof str !== 'string') return [];
  const items = str.split(';').map((s) => s.trim()).filter(Boolean);
  const result = [];

  for (const item of items) {
    // Format 1: "Name: 2: pieces"
    const parts = item.split(':').map((s) => s.trim());
    if (parts.length >= 3) {
      result.push({
        name: parts[0],
        qtyPer2: parseFloat(parts[1]) || 1,
        unit: parts[2] || 'unit',
      });
      continue;
    }

    // Format 2: "Name (2 pcs)"
    const match = item.match(/^([^(]+)\(([\d.]+)\s*([^)]*)\)$/);
    if (match) {
      result.push({
        name: match[1].trim(),
        qtyPer2: parseFloat(match[2]) || 1,
        unit: match[3].trim() || 'unit',
      });
      continue;
    }

    // Format 3: simple name only
    result.push({
      name: item,
      qtyPer2: 1,
      unit: 'unit',
    });
  }

  return result;
}

/**
 * Normalizes a boolean value from Yes/No, True/False, 1/0
 */
function parseBool(val, defaultVal = false) {
  if (val === undefined || val === null || val === '') return defaultVal;
  if (typeof val === 'boolean') return val;
  const s = String(val).trim().toLowerCase();
  return s === 'yes' || s === 'true' || s === '1' || s === 'y';
}

/**
 * Parse string into string array (comma or semicolon delimited)
 */
function parseStringArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  return String(val)
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Turns a Google Drive share link into a direct image URL usable in <img src>, so photos are shown
 * straight from Drive without downloading them. The file must be shared as "Anyone with the link".
 * Other http(s) URLs are kept as-is; anything else (e.g. a bare filename) is dropped.
 */
function toPhotoUrl(raw) {
  const url = String(raw || '').trim();
  const driveId =
    url.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/)?.[1] ||
    url.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?(?:.*&)?id=([\w-]{10,})/)?.[1];
  if (driveId) return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`;
  return /^https?:\/\/[^\s"'<>]+$/i.test(url) ? url : '';
}

/**
 * Import verified dishes into MongoDB
 */
async function bulkCreateDishes(incomingDishes, options = {}) {
  const { skipDuplicates = true, defaultPublished = true } = options;

  // 0. Register every ingredient and allergen in the admin master lists (Manage Ingredients /
  //    Manage Allergens) and reuse the master spelling, instead of leaving them only as text on dishes
  const prepared = incomingDishes.map((item) => ({
    ...item,
    allergens: Array.isArray(item.allergens) ? item.allergens : parseStringArray(item.allergens),
    ingredients: Array.isArray(item.ingredients) ? item.ingredients : parseIngredientsString(item.ingredients),
  }));
  const masterSync = await syncMasterData(prepared);
  const dishesList = masterSync.dishes;

  // 1. Category = the dish's course (Main, Side, Soup, Dessert, Kids), matched exactly and reused
  const resolveCategory = courseCategoryResolver();

  // 2. Preload existing dish names to detect duplicates
  const existingDishes = await Dish.find({}, 'name');
  const existingNames = new Set(existingDishes.map((d) => d.name.toLowerCase().trim()));

  const created = [];
  const skipped = [];
  const failed = [];

  for (const item of dishesList) {
    try {
      const cleanName = (item.name || '').trim();
      if (!cleanName) {
        failed.push({ name: 'Unknown', error: 'Missing dish name' });
        continue;
      }

      if (existingNames.has(cleanName.toLowerCase())) {
        if (skipDuplicates) {
          skipped.push({ name: cleanName, reason: 'Dish already exists in catalogue' });
          continue;
        }
      }

      const categoryId = await resolveCategory(item.type);

      const dishPayload = {
        name: cleanName,
        description: item.description || '',
        photoUrl: toPhotoUrl(item.photoUrl),
        categoryId,
        type: item.type || 'main',
        cuisineTags: Array.isArray(item.cuisineTags) ? item.cuisineTags : parseStringArray(item.cuisineTags),
        dietaryTags: Array.isArray(item.dietaryTags) ? item.dietaryTags : parseStringArray(item.dietaryTags),
        allergens: item.allergens,
        spiceLevel: SPICE_LEVELS.includes(item.spiceLevel) ? item.spiceLevel : 'none',
        baseServings: item.baseServings || 2,
        isTimeIntensive: Boolean(item.isTimeIntensive),
        freezingSuitability: Boolean(item.freezingSuitability),
        isKidsMeal: Boolean(item.isKidsMeal || item.type === 'kids'),
        suitableForAges1to5: Boolean(item.suitableForAges1to5 || item.isKidsMeal || item.type === 'kids'),
        storageDuration: item.storageDuration || '',
        storageInstructions: item.storageInstructions || '',
        reheatingInstructions: item.reheatingInstructions || '',
        cookingInstructions: item.cookingInstructions || '',
        isPublished: item.isPublished !== undefined ? Boolean(item.isPublished) : defaultPublished,
        ingredients: item.ingredients,
      };

      const newDish = await Dish.create(dishPayload);
      existingNames.add(cleanName.toLowerCase());
      created.push(newDish);
    } catch (err) {
      failed.push({ name: item.name || 'Unnamed Dish', error: err.message });
    }
  }

  return {
    success: true,
    totalReceived: dishesList.length,
    createdCount: created.length,
    skippedCount: skipped.length,
    failedCount: failed.length,
    skipped,
    failed,
    createdIds: created.map((d) => d._id),
    ingredientsCreated: masterSync.ingredientsCreated,
    allergensCreated: masterSync.allergensCreated,
  };
}

module.exports = {
  bulkCreateDishes,
  toPhotoUrl,
};
