// One-off data fix: node scripts/syncCategoriesToCourses.js
// Catalogue categories must be exactly the courses (Main, Side, Soup, Dessert, Kids, in that order). This links every
// dish to the category for its course, then deletes categories no dish uses any more (e.g. old
// "Meat & Poultry", "Seafood", "Pasta & Grains", "Sauces & Extras"). Safe to re-run.
const mongoose = require('mongoose');
const env = require('../config/env');
const Category = require('../models/shared/Category');
const Dish = require('../models/shared/Dish');
const { COURSE_CATEGORIES, courseCategoryResolver, ensureCourseCategories } = require('../services/shared/courseCategory.service');

(async () => {
  await mongoose.connect(env.MONGO_URI);
  await ensureCourseCategories();
  // Dishes marked as kids' meals become the Kids category (the separate Kids option is retired)
  const kidsMoved = await Dish.updateMany(
    { type: { $ne: 'kids' }, $or: [{ isKidsMeal: true }, { suitableForAges1to5: true }] },
    { $set: { type: 'kids' } }
  );
  console.log(`Kids assignments preserved: ${kidsMoved.modifiedCount} dish(es) moved to Kids.`);
  const resolve = courseCategoryResolver();

  let relinked = 0;
  for (const dish of await Dish.find({}, 'type categoryId')) {
    const categoryId = await resolve(dish.type);
    if (String(dish.categoryId) !== String(categoryId)) {
      await Dish.updateOne({ _id: dish._id }, { $set: { categoryId } });
      relinked += 1;
    }
  }

  const courseSlugs = [...new Set(Object.values(COURSE_CATEGORIES).map((c) => c.slug))];
  const removed = [];
  for (const category of await Category.find({ slug: { $nin: courseSlugs } })) {
    if (!(await Dish.exists({ categoryId: category._id }))) {
      await Category.deleteOne({ _id: category._id });
      removed.push(category.name);
    }
  }

  console.log(`Relinked ${relinked} dish(es) to their course category.`);
  console.log(removed.length ? `Removed unused categories: ${removed.join(', ')}.` : 'No unused categories to remove.');
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Category sync failed:', err.message);
  process.exit(1);
});
