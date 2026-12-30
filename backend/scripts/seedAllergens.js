// Adds the UK 14 major allergens, plus Wheat listed on its own as Chef Missy asked, to the Allergens list: node scripts/seedAllergens.js
// Names match what the recipe-library import writes on dishes (UI/src/utils/recipeLibraryImport.js),
// so client allergy warnings fire. Safe to re-run: existing entries are left untouched, nothing is deleted.
const mongoose = require('mongoose');
const env = require('../config/env');
const Allergy = require('../models/shared/Allergy');

const ALLERGENS = [
  'Celery',
  'Gluten',
  'Wheat',
  'Crustaceans',
  'Eggs',
  'Fish',
  'Lupin',
  'Milk',
  'Molluscs',
  'Mustard',
  'Tree Nuts',
  'Peanuts',
  'Sesame',
  'Soya',
  'Sulphites',
];

const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

(async () => {
  await mongoose.connect(env.MONGO_URI);
  const result = await Allergy.bulkWrite(
    ALLERGENS.map((name) => ({
      updateOne: {
        filter: { slug: slugify(name) },
        update: { $setOnInsert: { name, slug: slugify(name) } },
        upsert: true,
      },
    }))
  );
  console.log(`Allergens added: ${result.upsertedCount}, already present: ${ALLERGENS.length - result.upsertedCount}`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Seeding allergens failed:', err.message);
  process.exit(1);
});
