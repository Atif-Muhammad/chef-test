const mongoose = require('mongoose');

const IngredientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    defaultUnit: {
      type: String,
      default: 'g',
      trim: true,
    },
    // Shopping list group shown to clients (SHOPPING_GROUPS). Legacy 'Pantry' means not set yet:
    // the group is then guessed from the name.
    category: {
      type: String,
      default: 'Pantry',
      trim: true,
    },
    // Staple most kitchens already have (salt, oil, soy sauce): listed under Pantry Essentials.
    // null = not set yet, guessed from the name.
    isPantry: {
      type: Boolean,
      default: null,
    },
    // How the item is bought: '' (by weight/volume), pcs, tin, pack, bunch
    shoppingUnit: {
      type: String,
      enum: ['', 'pcs', 'tin', 'pack', 'bunch'],
      default: '',
    },
    // Grams (or ml for liquids) in one shopping unit, e.g. onion 150, tin 400. 0 = unknown.
    weightPerUnit: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Optional label for one unit, e.g. "1 tin (400 g)". Its bracket text is shown after the count.
    packLabel: {
      type: String,
      default: '',
      trim: true,
    },
    aliases: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ingredient', IngredientSchema);
