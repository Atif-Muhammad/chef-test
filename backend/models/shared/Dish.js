const mongoose = require('mongoose');

const IngredientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    qtyPer2: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    // "Show as Key Ingredient": only ticked names are shown to clients. Every line still counts for
    // allergens and shopping totals. While no line on a dish is ticked, clients see all names.
    isKey: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const AGE_GROUPS = ['1-2', '3-5', '6+'];

const DishSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    photoUrl: {
      type: String,
      default: '',
    },
    photos: {
      type: [String],
      default: [],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    cuisineTags: {
      type: [String],
      default: [],
    },
    dietaryTags: {
      type: [String],
      default: [],
    },
    allergens: {
      type: [String],
      default: [],
    },
    ingredients: {
      type: [IngredientSchema],
      default: [],
    },
    storageInstructions: {
      type: String,
      default: '',
    },
    storageDuration: {
      type: String,
      default: '',
    },
    freezingSuitability: {
      type: Boolean,
      default: false,
    },
    // Shown to clients once the chef has verified it; '' = not checked yet, so nothing is shown.
    // `freezingSuitability` stays her own unverified note from the recipe file.
    freezerLabel: {
      type: String,
      enum: ['', 'yes', 'no'],
      default: '',
    },
    reheatingInstructions: {
      type: String,
      default: '',
    },
    cookingInstructions: {
      type: String,
      default: '',
    },
    spiceLevel: {
      type: String,
      // Client scale is None / Mild / Spicy. 'medium' is only kept so existing Medium dishes still load
      // and save until Chef Missy reclassifies them; no form, filter or upload offers it any more.
      enum: ['none', 'mild', 'medium', 'spicy'],
      default: 'none',
    },
    nutritionalHighlights: {
      type: [String],
      default: [],
    },
    baseServings: {
      type: Number,
      default: 2,
    },
    isTimeIntensive: {
      type: Boolean,
      default: false,
    },
    // Made and sold as one whole batch (a loaf, 9 muffins): the amounts are for one batch
    isBatch: {
      type: Boolean,
      default: false,
    },
    // What one batch makes, shown to clients: "9 muffins", "1 whole cake"
    batchYield: {
      type: String,
      default: '',
      trim: true,
      maxlength: 40,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    // Custom dish made for one client's menu: hidden from the catalogue and never published, but the chef can
    // reuse it on other bookings or convert it to a catalogue dish.
    isCustom: {
      type: Boolean,
      default: false,
    },
    isKidsMeal: {
      type: Boolean,
      default: false,
    },
    suitableForAges1to5: {
      type: Boolean,
      default: false,
    },
    // Kids dishes only: the age groups the chef assigns (1-2, 3-5, 6+ years; admin review, replacing 6-12). Untagged kids dishes
    // show under "All Ages" only.
    ageGroups: {
      type: [{ type: String, enum: AGE_GROUPS }],
      default: [],
    },
    type: {
      type: String,
      enum: ['main', 'side', 'soup', 'dessert', 'kids', 'starter'],
      default: 'main',
    },
  },
  { timestamps: true }
);

DishSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Dish', DishSchema);
module.exports.AGE_GROUPS = AGE_GROUPS;
