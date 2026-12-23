const Category = require('../../models/shared/Category');

// Catalogue categories are exactly the courses the client uses: Main, Side, Soup, Dessert and Kids.
// Starters are served as sides.
const COURSE_CATEGORIES = {
  main: { name: 'Main', slug: 'main', order: 1 },
  side: { name: 'Side', slug: 'side', order: 2 },
  starter: { name: 'Side', slug: 'side', order: 2 },
  soup: { name: 'Soup', slug: 'soup', order: 3 },
  dessert: { name: 'Dessert', slug: 'dessert', order: 4 },
  kids: { name: 'Kids', slug: 'kids', order: 5 },
};

/**
 * Returns a function that maps a dish course (type) to its category id. Matches the existing category
 * by exact slug (never by partial name) and creates it only when missing, so imports and fixes reuse
 * the same category instead of making near-duplicates. `cache` keeps one lookup per course per run.
 */
function courseCategoryResolver() {
  const cache = new Map();
  return async function resolve(type) {
    const course = COURSE_CATEGORIES[String(type || '').toLowerCase()] || COURSE_CATEGORIES.main;
    if (cache.has(course.slug)) return cache.get(course.slug);
    const category = await Category.findOneAndUpdate(
      { slug: course.slug },
      { $setOnInsert: course },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    cache.set(course.slug, category._id);
    return category._id;
  };
}

// Makes sure the five course categories exist in the client's order (Main, Side, Soup, Dessert, Kids)
async function ensureCourseCategories() {
  const unique = [...new Map(Object.values(COURSE_CATEGORIES).map((c) => [c.slug, c])).values()];
  for (const c of unique) {
    await Category.updateOne({ slug: c.slug }, { $set: { order: c.order }, $setOnInsert: { name: c.name, slug: c.slug } }, { upsert: true });
  }
}

module.exports = { COURSE_CATEGORIES, courseCategoryResolver, ensureCourseCategories };
