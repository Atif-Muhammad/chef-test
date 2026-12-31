const mongoose = require('mongoose');
const { applyRecordedDishes } = require('../../utils/recordedDishes');
const { newBookingNumber } = require('../../utils/bookingNumber');

const VisitDishSchema = new mongoose.Schema(
  {
    dishId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Dish',
      required: true,
    },
    course: {
      type: String,
      // Must cover every Dish.type, otherwise saving a visit with that dish fails validation
      enum: ['main', 'side', 'soup', 'dessert', 'kids', 'starter'],
      default: 'main',
    },
    // Servings for this dish alone (2-6). Each dish is scaled separately before the shopping list combines them.
    servings: {
      type: Number,
      min: 2,
      max: 6,
      default: 2,
    },
    // Both copied from the dish. A batch counts as 2 servings (recipes are stored per 2), so 2, 4 or 6 = 1, 2 or 3 batches.
    isBatch: {
      type: Boolean,
      default: false,
    },
    batchYield: {
      type: String,
      default: '',
    },
    // Dish name as recorded on this booking (filled on save)
    dishName: {
      type: String,
      default: '',
      trim: true,
    },
    // Allergens for this booking only, e.g. after swapping an ingredient. null = use the dish's own.
    allergens: {
      type: [String],
      default: null,
    },
    // Chef's private note, never sent to clients
    customNotes: {
      type: String,
      default: '',
    },
    adjustedIngredients: [
      {
        name: { type: String, required: true },
        qty: { type: Number, default: 0 },
        unit: { type: String, default: '' },
        substitution: { type: String, default: '' },
        exclusion: { type: Boolean, default: false },
      },
    ],
  },
  { _id: false }
);

const ShoppingItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    // 0 with a unit such as "to taste" means no measured amount
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      default: '',
      trim: true,
    },
    // Shown in brackets after the amount, e.g. "≈450 g" for "3 onions" or "400 g" for "1 tin"
    packInfo: {
      type: String,
      default: '',
      trim: true,
    },
    // Client shopping list section (see services/shared/shoppingGroups.js)
    group: {
      type: String,
      default: 'Dry Goods',
      trim: true,
    },
    // Exact total the recipes need, e.g. "11 g" (chef only; `quantity` is the amount to buy)
    need: {
      type: String,
      default: '',
      trim: true,
    },
    // Basics listed separately under Check at Home
    isPantry: {
      type: Boolean,
      default: false,
    },
    substitution: {
      type: String,
      default: '',
      trim: true,
    },
    adminAdjustment: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
    },
    // The menu changed after the chef edited this line by hand: she should check the amount
    needsCheck: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const VisitSchema = new mongoose.Schema(
  {
    // Short reference clients and Chef Missy can quote, e.g. K7M2QX (given on first save)
    bookingNumber: {
      type: String,
      unique: true,
      sparse: true,
      immutable: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    visitDate: {
      type: Date,
      required: true,
    },
    adults: {
      type: Number,
      default: 2,
      min: 1,
    },
    children: {
      type: Number,
      default: 0,
      min: 0,
    },
    childrenAges: {
      type: String,
      default: '',
      trim: true,
    },
    guests: {
      type: Number,
      required: true,
      min: 1,
    },
    specialRequests: {
      type: String,
      default: '',
      trim: true,
    },
    notes: {
      type: String,
      default: '',
    },
    preparedBy: {
      type: String,
      default: 'Chef Missy',
      trim: true,
    },
    dishes: {
      type: [VisitDishSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'ready', 'completed', 'cancelled'],
      default: 'pending',
    },
    arrivalWindow: {
      type: String,
      default: '',
      trim: true,
    },
    chefNotes: {
      type: String,
      default: '',
      trim: true,
    },
    cancellationReason: {
      type: String,
      default: '',
      trim: true,
    },
    cancelledBy: {
      type: String,
      enum: ['client', 'admin', null],
      default: null,
    },
    shoppingList: {
      type: [ShoppingItemSchema],
      default: [],
    },
    shoppingListShared: {
      type: Boolean,
      default: false,
    },
    // Optional shopping service: Chef Missy buys the ingredients for an extra AED 50
    shoppingRequested: {
      type: Boolean,
      default: false,
    },
    // Client requests to change a submitted menu; Chef Missy marks them resolved
    changeRequests: {
      type: [
        {
          // 'date' and its fields only exist on older bookings: date changes now go through WhatsApp
          kind: { type: String, enum: ['change', 'date'], default: 'change' },
          message: { type: String, default: '', trim: true, maxlength: 500 },
          preferredDate: { type: Date, default: null },
          preferredSlot: { type: String, enum: ['', 'Morning', 'Afternoon'], default: '' },
          outcome: { type: String, enum: ['', 'accepted', 'declined'], default: '' },
          reply: { type: String, default: '', trim: true, maxlength: 300 },
          status: { type: String, enum: ['open', 'resolved'], default: 'open' },
          createdAt: { type: Date, default: Date.now },
          resolvedAt: { type: Date, default: null },
        },
      ],
      default: [],
    },
    scheduledByAdmin: {
      type: Boolean,
      default: false,
    },
    // When the client submitted their menu; after that only Chef Missy changes it
    submittedAt: {
      type: Date,
      default: null,
    },
    reminderSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toObject: { transform: applyRecordedDishes },
    toJSON: { transform: applyRecordedDishes },
  }
);

VisitSchema.pre('save', async function giveBookingNumber() {
  if (!this.bookingNumber) this.bookingNumber = await newBookingNumber((bookingNumber) => this.constructor.exists({ bookingNumber }));
});

// Record the name of every dish that doesn't have one yet
VisitSchema.pre('save', async function recordDishNames() {
  const missing = (this.dishes || []).filter((d) => d.dishId && !d.dishName);
  if (!missing.length) return;
  const idOf = (d) => String(d.dishId._id || d.dishId);
  const found = await mongoose.model('Dish').find({ _id: { $in: missing.map(idOf) } }).select('name').lean();
  const names = new Map(found.map((d) => [String(d._id), d.name]));
  missing.forEach((d) => {
    d.dishName = names.get(idOf(d)) || '';
  });
});

module.exports = mongoose.model('Visit', VisitSchema);
