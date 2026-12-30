const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Dish = require('../../models/shared/Dish');
const Category = require('../../models/shared/Category');
const { serializeDish, serializeDishes } = require('../../services/shared/dishSerializer');
const { allergensMatch } = require('../../utils/allergens');

// Category is the single choice per dish: the course (type) and the Kids flag follow from it
const COURSE_SLUGS = ['main', 'side', 'soup', 'dessert', 'kids'];
async function applyCategoryCourse(body) {
  if (!body.categoryId || !mongoose.Types.ObjectId.isValid(String(body.categoryId))) return;
  const cat = await Category.findById(body.categoryId).select('slug').lean();
  if (!cat) return;
  const slug = String(cat.slug || '').toLowerCase();
  body.type = COURSE_SLUGS.includes(slug) ? slug : 'main';
  body.isKidsMeal = body.type === 'kids';
  body.suitableForAges1to5 = body.type === 'kids';
  if (body.type !== 'kids') body.ageGroups = []; // age groups only apply to Kids dishes
}

// Keeps only known age groups, once each, in their natural order
function cleanAgeGroups(body) {
  if (body.ageGroups === undefined) return;
  // '6-12' was the earlier client-review band; the admin review replaced it with '6+'
  const wanted = new Set(
    (Array.isArray(body.ageGroups) ? body.ageGroups : [body.ageGroups]).map((g) => (String(g).trim() === '6-12' ? '6+' : String(g).trim()))
  );
  body.ageGroups = Dish.AGE_GROUPS.filter((g) => wanted.has(g));
}

// Builds the Mongo filter for the admin dish list (shared by the list and bulk status actions)
async function buildDishFilter({ search, category, dietaryTag, allergen, status, includeCustom } = {}) {

  const andConditions = [];

  // 1. Search (name, description, cuisineTags)
  if (search && search.trim()) {
    const q = search.trim();
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    andConditions.push({
      $or: [
        { name: regex },
        { description: regex },
        { cuisineTags: regex },
      ],
    });
  }

  // 2. Category / Course
  if (category && category.trim()) {
    const catTrim = category.trim();
    if (mongoose.Types.ObjectId.isValid(catTrim) && String(new mongoose.Types.ObjectId(catTrim)) === catTrim) {
      andConditions.push({ categoryId: catTrim });
    } else {
      const escaped = catTrim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const catDocs = await Category.find({
        name: new RegExp(`^${escaped}$`, 'i'),
      }).select('_id');
      const catIds = catDocs.map((c) => c._id);
      const lower = catTrim.toLowerCase();

      const catOr = [{ type: lower }];
      if (catIds.length > 0) {
        catOr.push({ categoryId: { $in: catIds } });
      }
      andConditions.push({ $or: catOr });
    }
  }

  // 3. Dietary tag
  if (dietaryTag && dietaryTag.trim()) {
    const escaped = dietaryTag.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    andConditions.push({
      dietaryTags: new RegExp(`^${escaped}$`, 'i'),
    });
  }

  // 4. Allergen
  if (allergen && allergen.trim()) {
    const allg = allergen.trim();
    if (allg === 'none') {
      andConditions.push({
        $or: [
          { allergens: { $size: 0 } },
          { allergens: { $exists: false } },
        ],
      });
    } else if (allg === 'has_allergens') {
      andConditions.push({
        allergens: { $exists: true, $ne: [] },
      });
    } else {
      const names = await Dish.distinct('allergens');
      andConditions.push({ allergens: { $in: names.filter((name) => allergensMatch(allg, name)) } });
    }
  }

  // Custom dishes stay out of the catalogue list unless asked for
  if (status === 'custom') {
    andConditions.push({ isCustom: true });
  } else if (includeCustom !== 'true') {
    andConditions.push({ isCustom: { $ne: true } });
  }

  // 5. Status
  if (status) {
    if (status === 'active') {
      andConditions.push({ isPublished: true });
    } else if (status === 'inactive') {
      andConditions.push({ isPublished: false });
    } else if (status === 'no_key') {
      andConditions.push({ 'ingredients.isKey': { $ne: true } });
    }
  }

  return andConditions.length > 0 ? { $and: andConditions } : {};
}

// Entries that need Chef Missy's review before publishing: duplicate names and likely test entries.
// They are labelled in the list and skipped by bulk activation.
const TEST_NAME = /^(test|abc|abd|asd|xyz|sample|dummy)\b|\btest\b/i;
async function getReviewFlags() {
  const all = await Dish.find({ isCustom: { $ne: true } }, 'name').lean();
  const counts = new Map();
  all.forEach((d) => {
    const key = String(d.name || '').trim().toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const flags = new Map();
  all.forEach((d) => {
    const name = String(d.name || '').trim();
    const reasons = [];
    if (counts.get(name.toLowerCase()) > 1) reasons.push('Duplicate name');
    if (name.length < 4 || TEST_NAME.test(name)) reasons.push('Possible test entry');
    if (reasons.length) flags.set(String(d._id), reasons);
  });
  return flags;
}

// Dish CRUD with pagination and filtering
exports.getAllDishesAdmin = async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const query = await buildDishFilter(req.query);
    const reviewFlags = await getReviewFlags();

    const isPaginated = page !== undefined || limit !== undefined;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

    const total = await Dish.countDocuments(query);

    let dishQuery = Dish.find(query)
      .populate('categoryId', 'name slug')
      .sort({ createdAt: -1 });

    if (isPaginated) {
      dishQuery = dishQuery.skip((pageNum - 1) * pageLimit).limit(pageLimit);
    }

    const dishes = await dishQuery;
    const serialized = serializeDishes(dishes, true).map((d) => ({
      ...d,
      reviewFlags: reviewFlags.get(String(d._id)) || [],
    }));

    return res.json({
      dishes: serialized,
      total,
      page: isPaginated ? pageNum : 1,
      limit: isPaginated ? pageLimit : total,
      hasMore: isPaginated ? pageNum * pageLimit < total : false,
    });
  } catch (err) {
    next(err);
  }
};

exports.getDishByIdAdmin = async (req, res, next) => {
  try {
    const dish = await Dish.findById(req.params.id).populate('categoryId', 'name slug');
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });
    return res.json({ dish: serializeDish(dish, true) });
  } catch (err) {
    next(err);
  }
};

exports.createDish = async (req, res, next) => {
  try {
    if (Array.isArray(req.body.photos) && req.body.photos.length > 0 && !req.body.photoUrl) {
      req.body.photoUrl = req.body.photos[0];
    } else if (req.body.photoUrl && (!req.body.photos || req.body.photos.length === 0)) {
      req.body.photos = [req.body.photoUrl];
    }
    cleanAgeGroups(req.body);
    await applyCategoryCourse(req.body);
    if (req.body.isKidsMeal !== undefined || req.body.suitableForAges1to5 !== undefined) {
      const isKids = Boolean(req.body.isKidsMeal || req.body.suitableForAges1to5);
      req.body.isKidsMeal = isKids;
      req.body.suitableForAges1to5 = isKids;
    }
    req.body.isCustom = req.body.isCustom === true;
    if (req.body.isCustom) req.body.isPublished = false;
    const dish = await Dish.create(req.body);
    const populated = await Dish.findById(dish._id).populate('categoryId', 'name slug');
    return res.status(201).json({ dish: serializeDish(populated, true) });
  } catch (err) {
    next(err);
  }
};

exports.updateDish = async (req, res, next) => {
  try {
    const existing = await Dish.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Dish not found.' });

    // Handle photo removal from disk folder if photos list was modified directly
    if (Array.isArray(req.body.photos)) {
      const oldPhotos = Array.isArray(existing.photos) && existing.photos.length > 0
        ? existing.photos
        : existing.photoUrl ? [existing.photoUrl] : [];

      const removedPhotos = oldPhotos.filter((p) => !req.body.photos.includes(p));
      for (const remUrl of removedPhotos) {
        try {
          const filePath = path.join(__dirname, '..', '..', remUrl.replace(/^\//, ''));
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch (err) {
          console.warn('Error removing deleted image file:', remUrl, err.message);
        }
      }

      req.body.photoUrl = req.body.photos[0] || '';
    }

    // If dish name changed, rename upload directory and update photo URLs
    if (req.body.name && req.body.name !== existing.name) {
      const oldSlug = (existing.name || 'dish').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const newSlug = (req.body.name || 'dish').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      if (oldSlug !== newSlug) {
        const oldDir = path.join(__dirname, '..', '..', 'uploads', oldSlug);
        const newDir = path.join(__dirname, '..', '..', 'uploads', newSlug);
        if (fs.existsSync(oldDir)) {
          if (!fs.existsSync(newDir)) fs.mkdirSync(newDir, { recursive: true });
          const files = fs.readdirSync(oldDir);
          files.forEach((f) => fs.renameSync(path.join(oldDir, f), path.join(newDir, f)));
          try { fs.rmdirSync(oldDir); } catch (e) {}
        }

        const photosList = Array.isArray(req.body.photos) ? req.body.photos : existing.photos || [];
        const updatedUrls = photosList.map((u) => u.replace(`/uploads/${oldSlug}/`, `/uploads/${newSlug}/`));
        req.body.photos = updatedUrls;
        req.body.photoUrl = updatedUrls[0] || '';
      }
    }

    cleanAgeGroups(req.body);
    await applyCategoryCourse(req.body);
    if (req.body.isKidsMeal !== undefined || req.body.suitableForAges1to5 !== undefined) {
      const isKids = Boolean(req.body.isKidsMeal || req.body.suitableForAges1to5);
      req.body.isKidsMeal = isKids;
      req.body.suitableForAges1to5 = isKids;
    }

    // A custom dish can't be published. Converting it (isCustom: false) makes it an inactive catalogue dish first.
    if (req.body.isCustom !== undefined) req.body.isCustom = req.body.isCustom === true;
    if (existing.isCustom || req.body.isCustom) req.body.isPublished = false;

    const dish = await Dish.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate('categoryId', 'name slug');

    return res.json({ dish: serializeDish(dish, true) });
  } catch (err) {
    next(err);
  }
};

exports.deleteDish = async (req, res, next) => {
  try {
    const dish = await Dish.findByIdAndDelete(req.params.id);
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });

    // Remove dish upload folder from disk
    const slug = (dish.name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (slug) {
      const dir = path.join(__dirname, '..', '..', 'uploads', slug);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }

    return res.json({ message: 'Dish and photos deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.updateDishPhotos = async (req, res, next) => {
  try {
    const dish = await Dish.findById(req.params.id).populate('categoryId', 'name slug');
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });

    const slug = (dish.name || 'dish')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'dish';

    // Parse kept existing photos
    let keptPhotos = [];
    if (req.body.keepPhotos) {
      try {
        keptPhotos = Array.isArray(req.body.keepPhotos)
          ? req.body.keepPhotos
          : JSON.parse(req.body.keepPhotos);
      } catch (e) {
        keptPhotos = typeof req.body.keepPhotos === 'string' ? [req.body.keepPhotos] : [];
      }
    } else if (req.body.photos && typeof req.body.photos === 'string') {
      try {
        keptPhotos = JSON.parse(req.body.photos);
      } catch (e) {
        keptPhotos = [];
      }
    }

    // Newly uploaded files from multer
    const newFiles = req.files || (req.file ? [req.file] : []);
    const newUrls = newFiles.map((f) => `/uploads/${slug}/${f.filename}`);

    const oldPhotos = Array.isArray(dish.photos) && dish.photos.length > 0
      ? dish.photos
      : dish.photoUrl ? [dish.photoUrl] : [];

    // Delete any removed photos from disk
    const removedPhotos = oldPhotos.filter((p) => !keptPhotos.includes(p));
    for (const remUrl of removedPhotos) {
      try {
        const filePath = path.join(__dirname, '..', '..', remUrl.replace(/^\//, ''));
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.warn('Error deleting photo from disk:', remUrl, err.message);
      }
    }

    // Combine kept + newly uploaded (max 3 images)
    const combinedPhotos = [...keptPhotos, ...newUrls].slice(0, 3);
    dish.photos = combinedPhotos;
    dish.photoUrl = combinedPhotos[0] || '';
    await dish.save();

    return res.json({
      message: 'Dish photos updated successfully.',
      dish: serializeDish(dish, true),
      photos: dish.photos,
      photoUrl: dish.photoUrl,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateDishPhoto = exports.updateDishPhotos;

// Category CRUD
exports.getCategories = async (req, res, next) => {
  try {
    const [categories, counts] = await Promise.all([
      Category.find().sort({ order: 1, name: 1 }).lean(),
      Dish.aggregate([
        { $match: { isCustom: { $ne: true } } },
        { $group: { _id: '$categoryId', total: { $sum: 1 }, published: { $sum: { $cond: ['$isPublished', 1, 0] } } } },
      ]),
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c]));
    return res.json({
      categories: categories.map((c) => {
        const { total = 0, published = 0 } = byId.get(String(c._id)) || {};
        return { ...c, total, published };
      }),
    });
  } catch (err) {
    next(err);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    const { name, slug, order } = req.body;
    const category = await Category.create({
      name,
      slug: slug || name.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''),
      order: order || 0,
    });
    return res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
};

exports.updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    return res.json({ category });
  } catch (err) {
    next(err);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    return res.json({ message: 'Category deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

// Bulk Activate / Deactivate. Target either explicit `ids` or every dish matching `filters`
// ("select all matching"). Flagged entries (duplicates, likely tests) are never activated in bulk.
// `dryRun` returns the counts so the admin can confirm before anything changes.
exports.bulkUpdateDishStatus = async (req, res, next) => {
  try {
    const { ids, filters, isPublished, dryRun } = req.body || {};
    if (typeof isPublished !== 'boolean') {
      return res.status(400).json({ message: 'isPublished must be true or false.' });
    }
    let target;
    if (Array.isArray(ids) && ids.length > 0) {
      target = { _id: { $in: ids.filter((id) => mongoose.Types.ObjectId.isValid(id)) } };
    } else if (filters && typeof filters === 'object') {
      // only plain string filter values, same as the list query string
      const safe = Object.fromEntries(
        ['search', 'category', 'dietaryTag', 'allergen', 'status'].map((k) => [k, typeof filters[k] === 'string' ? filters[k] : undefined])
      );
      target = await buildDishFilter(safe);
    } else {
      return res.status(400).json({ message: 'Select dishes or a filter first.' });
    }

    // Custom dishes are never published in bulk: they have to be converted first
    const matching = await Dish.find({ $and: [target, { isCustom: { $ne: true } }] }, '_id isPublished').lean();
    const flags = isPublished ? await getReviewFlags() : new Map();
    const skipped = matching.filter((d) => flags.has(String(d._id)));
    const toChange = matching.filter((d) => !flags.has(String(d._id)) && d.isPublished !== isPublished);

    if (!dryRun && toChange.length) {
      await Dish.updateMany({ _id: { $in: toChange.map((d) => d._id) } }, { $set: { isPublished } });
    }
    return res.json({
      matched: matching.length,
      changed: toChange.length,
      skippedFlagged: skipped.length,
      alreadyInState: matching.length - toChange.length - skipped.length,
      dryRun: Boolean(dryRun),
    });
  } catch (err) {
    next(err);
  }
};

// Bulk dish import: the admin UI parses the recipe library .xlsx in the browser and posts the dishes as JSON
exports.bulkImportDishes = async (req, res, next) => {
  try {
    const { bulkCreateDishes } = require('../../services/shared/dishExcelService');
    const dishesList = req.body.dishes;

    if (!dishesList || !Array.isArray(dishesList) || dishesList.length === 0) {
      return res.status(400).json({ message: 'No valid dishes provided for import.' });
    }

    const options = {
      skipDuplicates: req.body.skipDuplicates !== false && req.body.skipDuplicates !== 'false',
      defaultPublished: req.body.defaultPublished !== false && req.body.defaultPublished !== 'false',
    };

    const result = await bulkCreateDishes(dishesList, options);
    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
};
