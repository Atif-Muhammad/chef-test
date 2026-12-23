// One-off data fix: node scripts/syncMasterData.js
// Dishes uploaded before the upload registered master data only carry ingredient/allergen text.
// This adds every ingredient and allergen used by existing dishes to Manage Ingredients and
// Manage Allergens (no duplicates, case-insensitive), and aligns dish allergen spelling with the
// master list. It never deletes anything and is safe to re-run.
const mongoose = require('mongoose');
const env = require('../config/env');
const Dish = require('../models/shared/Dish');
const { syncMasterData } = require('../services/shared/masterData.service');

(async () => {
  await mongoose.connect(env.MONGO_URI);
  const dishes = await Dish.find({}, 'ingredients allergens').lean();
  const result = await syncMasterData(dishes);

  let respelled = 0;
  for (let i = 0; i < dishes.length; i += 1) {
    const before = dishes[i].allergens || [];
    const after = result.dishes[i].allergens;
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      await Dish.updateOne({ _id: dishes[i]._id }, { $set: { allergens: after } });
      respelled += 1;
    }
  }

  console.log(
    `Ingredients added: ${result.ingredientsCreated} (aliases added to ${result.ingredientAliasesAdded} existing). ` +
      `Allergens added: ${result.allergensCreated}. Dishes with allergen spelling aligned: ${respelled}.`
  );
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Master data sync failed:', err.message);
  process.exit(1);
});
