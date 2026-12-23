const Ingredient = require('../../models/shared/Ingredient');
const { SHOPPING_GROUPS, classifyIngredient, legacyGroup } = require('../../services/shared/shoppingGroups');

const SHOPPING_UNITS = ['', 'pcs', 'tin', 'pack', 'bunch'];

const parseAliases = (aliases) =>
  Array.isArray(aliases)
    ? aliases.map((a) => String(a).trim()).filter(Boolean)
    : typeof aliases === 'string'
    ? aliases.split(',').map((a) => a.trim()).filter(Boolean)
    : undefined;

/**
 * Reads the shopping settings from a request body. Returns { data } or { error }.
 * Only fields present in the body are returned, so updates leave the others alone.
 */
function readShoppingSettings(body) {
  const data = {};
  if (body.category !== undefined) {
    const category = String(body.category || '').trim();
    if (category && !SHOPPING_GROUPS.includes(category)) {
      return { error: `Shopping group must be one of: ${SHOPPING_GROUPS.join(', ')}.` };
    }
    data.category = category || 'Pantry'; // empty = not set, guessed from the name
  }
  if (body.isPantry !== undefined) {
    data.isPantry = body.isPantry === null || body.isPantry === '' ? null : body.isPantry === true || body.isPantry === 'true';
  }
  if (body.shoppingUnit !== undefined) {
    const unit = String(body.shoppingUnit || '').trim();
    if (!SHOPPING_UNITS.includes(unit)) return { error: 'Shopping unit must be pcs, tin, pack, bunch or empty.' };
    data.shoppingUnit = unit;
  }
  if (body.weightPerUnit !== undefined) {
    const w = body.weightPerUnit === '' || body.weightPerUnit === null ? 0 : Number(body.weightPerUnit);
    if (!Number.isFinite(w) || w < 0 || w > 100000) return { error: 'Weight per unit must be a number of grams (or ml), 0 or more.' };
    data.weightPerUnit = w;
  }
  if (body.packLabel !== undefined) data.packLabel = String(body.packLabel || '').trim().slice(0, 80);
  return { data };
}

// Adds the group and pantry setting that apply now (explicit or guessed), so the admin sees what clients get
const withEffective = (ing) => {
  const obj = typeof ing.toObject === 'function' ? ing.toObject() : ing;
  const effective = classifyIngredient(obj.name, obj);
  return {
    ...obj,
    effectiveGroup: effective.group,
    effectivePantry: effective.isPantry,
    groupIsGuessed: !legacyGroup(obj.category),
    pantryIsGuessed: typeof obj.isPantry !== 'boolean',
  };
};

exports.getIngredients = async (req, res, next) => {
  try {
    const ingredients = await Ingredient.find().sort({ category: 1, name: 1 }).lean();
    return res.json({ ingredients: ingredients.map(withEffective), groups: SHOPPING_GROUPS, shoppingUnits: SHOPPING_UNITS });
  } catch (err) {
    next(err);
  }
};

exports.createIngredient = async (req, res, next) => {
  try {
    const { name, defaultUnit, aliases } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Ingredient name is required.' });
    }

    const existing = await Ingredient.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ message: 'Ingredient already exists.' });
    }

    const { data, error } = readShoppingSettings(req.body);
    if (error) return res.status(400).json({ message: error });

    const ingredient = await Ingredient.create({
      name: name.trim(),
      defaultUnit: (defaultUnit || 'g').trim(),
      aliases: parseAliases(aliases) || [],
      ...data,
    });

    return res.status(201).json({ ingredient: withEffective(ingredient) });
  } catch (err) {
    next(err);
  }
};

exports.updateIngredient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, defaultUnit, aliases } = req.body;

    const { data, error } = readShoppingSettings(req.body);
    if (error) return res.status(400).json({ message: error });

    const updateData = { ...data };
    if (name) updateData.name = name.trim();
    if (defaultUnit) updateData.defaultUnit = defaultUnit.trim();
    const parsedAliases = parseAliases(aliases);
    if (parsedAliases !== undefined) updateData.aliases = parsedAliases;

    const ingredient = await Ingredient.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!ingredient) {
      return res.status(404).json({ message: 'Ingredient not found.' });
    }

    return res.json({ ingredient: withEffective(ingredient) });
  } catch (err) {
    next(err);
  }
};

exports.deleteIngredient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const ingredient = await Ingredient.findByIdAndDelete(id);
    if (!ingredient) {
      return res.status(404).json({ message: 'Ingredient not found.' });
    }
    return res.json({ message: 'Ingredient deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
