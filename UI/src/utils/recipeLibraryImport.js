import * as XLSX from 'xlsx';

/**
 * Parser for the "Master Recipe Library" workbook (.xlsx).
 * Tabs: "Dish Catalogue" (one row per dish, keyed by ID), "Ingredients" and "Method - Chef Only"
 * (many rows per dish, keyed by Dish ID) and optionally "Photo Register" (photo URL per dish).
 * Produces the same dish objects the bulk-import endpoint already accepts.
 */

const COURSES = ['main', 'side', 'soup', 'dessert', 'kids'];

// Customer-facing dietary tags from the sheet's "Rules & Tags" tab. Conditional values such as
// "Vegetarian (verify cheese)" are NOT published as tags; they go to the private chef notes instead.
const DIETARY_TAGS = [
  'Vegan',
  'Vegetarian',
  'Pescatarian',
  'Dairy-Free',
  'Gluten-Free',
  'Egg-Free',
  'Nut-Free',
  'No Onion',
  'No Garlic',
  'Halal-Suitable',
  'Pregnancy Considerations',
];

// UK 14 major allergens. The draft allergen text is free-form ("Milk (Feta)", "Tree Nuts (Walnuts)",
// "Soy possible in chocolate"), so each name is detected by keywords. Possible/conditional mentions are
// included on purpose: for allergens it is safer to over-flag than to miss one.
const ALLERGEN_KEYWORDS = [
  ['Celery', /celery|celeriac/],
  ['Gluten', /gluten|wheat|barley|\brye\b|\boats?\b|spelt|flour|breadcrumb|pasta|orzo|couscous/],
  ['Wheat', /\bwheat|\bspelt|couscous|semolina|bulgur/], // not buckwheat; the dish is tagged Gluten too
  ['Crustaceans', /crustacean|prawn|shrimp|crab|lobster|langoustine|crayfish/],
  ['Eggs', /\beggs?\b/],
  ['Fish', /\bfish\b|salmon|\bcod\b|tuna|anchov|mackerel|haddock|trout|sardine/],
  ['Lupin', /lupin/],
  // plant "milk"/"cream"/"butter" (coconut milk, oat milk, peanut butter, butter beans) are not dairy
  ['Milk', /(?<!(coconut|oat|almond|soya?|rice|cashew) )(milk|cream)|(?<!(peanut|nut|cocoa|shea|almond|cashew) )butter(?! ?beans?)|dairy|cheese|yog(h)?urt|feta|parmesan|ricotta|mozzarella|halloumi|paneer|mascarpone|ghee|whey/],
  ['Molluscs', /mollusc|mussel|oyster|squid|clam|scallop|octopus|calamari/],
  ['Mustard', /mustard/],
  ['Tree Nuts', /tree[- ]?nut|almond|walnut|cashew|hazelnut|pistachio|pecan|pine ?nut|macadamia|brazil nut/],
  ['Peanuts', /peanut/],
  ['Sesame', /sesame|tahini/],
  ['Soya', /\bsoy|soya|tofu|edamame|miso|tamari/],
  ['Sulphites', /sulph|sulfit|sulfur|\bwine\b/],
];

const NO_ALLERGEN = /^(none( identified| intentionally added)?|no (major )?allergens( identified)?)$/i;

const str = (v) => (v === undefined || v === null ? '' : String(v).trim());
const splitList = (v) => str(v).split(/[;,]/).map((s) => s.trim()).filter(Boolean);

/** Returns the sheet whose name contains `term` (case-insensitive) as row objects. */
function readTab(workbook, term) {
  const name = workbook.SheetNames.find((n) => n.toLowerCase().includes(term));
  return name ? XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: '' }) : [];
}

/** Value of the first column whose header contains every given term (case-insensitive). */
function col(row, ...terms) {
  const key = Object.keys(row).find((k) => terms.every((t) => k.toLowerCase().includes(t)));
  return key ? str(row[key]) : '';
}

const groupByDishId = (rows) => {
  const map = new Map();
  for (const row of rows) {
    const id = col(row, 'dish id');
    if (!id) continue;
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(row);
  }
  return map;
};

/** True when the workbook is the recipe library (has a "Dish Catalogue" tab). */
export function isRecipeLibraryWorkbook(workbook) {
  return workbook.SheetNames.some((n) => n.toLowerCase().includes('dish catalogue'));
}

// Sheet "Category" is the course ("Main", "Side / Dip", "Breakfast / Dessert"). Sauces, dips, dressings
// and toppings are filed under Side: the client wants only Main, Side, Soup, Dessert and Kids.
const EXTRAS = /sauce|condiment|dressing|dip|topping/;

function parseCourse(category) {
  const parts = category.toLowerCase().split('/').map((s) => s.trim());
  const isExtra = parts.some((p) => EXTRAS.test(p));
  const course = parts.map((p) => COURSES.find((c) => p.startsWith(c))).find(Boolean) || (isExtra ? 'side' : '');
  if (!course) return { type: '', categoryName: '' };
  return {
    type: course,
    categoryName: course.charAt(0).toUpperCase() + course.slice(1),
  };
}

function parseDietary(raw) {
  const tags = [];
  const notes = [];
  for (const item of splitList(raw)) {
    const tag = DIETARY_TAGS.find((t) => t.toLowerCase() === item.toLowerCase());
    if (tag) {
      if (!tags.includes(tag)) tags.push(tag);
    } else {
      notes.push(item);
    }
  }
  return { tags, notes };
}

export function parseAllergens(raw) {
  const text = str(raw);
  if (!text || NO_ALLERGEN.test(text)) return [];
  const lower = text.toLowerCase();
  return ALLERGEN_KEYWORDS.filter(([, re]) => re.test(lower)).map(([name]) => name);
}

// "piece"/"pieces"/"pc" -> "pcs" so they match the unit dropdown; anything else is kept as written.
const UNIT_ALIASES = { piece: 'pcs', pieces: 'pcs', pc: 'pcs', pcs: 'pcs' };

function parseIngredient(row) {
  const name = col(row, 'ingredient');
  if (!name) return null;

  // Unit cells sometimes carry a note: "g, roughly sliced" -> unit "g", note added to the name
  const [unitRaw, ...unitNote] = col(row, 'unit').split(',').map((s) => s.trim());
  const unit = UNIT_ALIASES[unitRaw.toLowerCase()] || unitRaw || 'to taste';

  // Ranges ("1-1.5") use the lower value; "to taste" style rows have no quantity (0)
  const qty = parseFloat(col(row, 'quantity'));
  return {
    name: unitNote.length ? `${name} (${unitNote.join(', ')})` : name,
    qtyPer2: Number.isFinite(qty) && qty >= 0 ? qty : 0,
    unit,
  };
}

/**
 * Parses the client's workbook into { dishes, summary } in the bulk-import format.
 * Rows marked Draft/Review import as unpublished so nothing unverified reaches clients.
 */
export function parseRecipeLibrary(workbook) {
  const catalogue = readTab(workbook, 'dish catalogue');
  const ingredientsById = groupByDishId(readTab(workbook, 'ingredient'));
  const methodById = groupByDishId(readTab(workbook, 'method'));
  const photosById = new Map(
    readTab(workbook, 'photo').map((r) => [col(r, 'dish id'), col(r, 'photo', 'url')])
  );

  const dishes = [];
  catalogue.forEach((row, idx) => {
    const id = col(row, 'id');
    const name = col(row, 'dish name');
    if (!id && !name) return;

    const errors = [];
    if (!name) errors.push('Missing Dish Name');

    const category = col(row, 'category');
    const { type, categoryName } = parseCourse(category);
    if (!type) errors.push(`Unknown category "${category}". Expected Main, Side, Soup, Dessert or Kids.`);

    const status = col(row, 'status');
    const dietary = parseDietary(col(row, 'dietary'));
    const allergenText = col(row, 'allergen');
    const freezerClient = col(row, 'client', 'freezer');
    const storageMethod = col(row, 'client', 'storage method') || col(row, 'storage method');
    const storageTemp = col(row, 'client', 'temperature');

    const ingredientRows = ingredientsById.get(id) || [];
    const ingredients = ingredientRows.map(parseIngredient).filter(Boolean);
    const sections = [...new Set(ingredientRows.map((r) => col(r, 'section')).filter(Boolean))];
    const steps = (methodById.get(id) || [])
      .filter((r) => col(r, 'method'))
      .sort((a, b) => Number(col(a, 'step')) - Number(col(b, 'step')))
      .map((r, i) => `${i + 1}. ${col(r, 'method')}`);

    // Everything internal / unverified stays in the private chef notes (never sent to clients)
    const notes = [
      `Library ID: ${id}`,
      status && `Recipe status: ${status}`,
      `Time: prep ${col(row, 'prep') || '?'} min, cooking ${col(row, 'cooking min') || '?'} min, total ${col(row, 'total') || '?'} min`,
      allergenText && `Allergen notes (draft): ${allergenText}`,
      dietary.notes.length && `Dietary notes: ${dietary.notes.join('; ')}`,
      col(row, 'freezer', 'provisional') && `Freezer (provisional): ${col(row, 'freezer', 'provisional')}`,
      col(row, 'freezing notes') && `Freezing notes: ${col(row, 'freezing notes')}`,
      col(row, 'storage verified') && `Storage verified: ${col(row, 'storage verified')}`,
      sections.length > 1 && `Ingredient sections: ${sections.join('; ')}`,
      col(row, 'source') && `Source: ${col(row, 'source')}`,
      col(row, 'photo filename') && `Photo file: ${col(row, 'photo filename')}`,
    ].filter(Boolean);

    if (!ingredients.length) errors.push(`No ingredients found for ${id} in the Ingredients tab`);

    const isValid = errors.length === 0;
    dishes.push({
      rowNumber: idx + 2,
      name,
      type: type || 'main',
      categoryName,
      description: col(row, 'description'),
      cuisineTags: splitList(col(row, 'cuisine')),
      dietaryTags: dietary.tags,
      allergens: parseAllergens(allergenText),
      spiceLevel: ['none', 'mild', 'spicy'].includes(col(row, 'spice').toLowerCase())
        ? col(row, 'spice').toLowerCase()
        : 'none',
      baseServings: 2,
      isTimeIntensive: /^yes/i.test(col(row, 'time-intensive')),
      freezingSuitability: /^yes/i.test(freezerClient || col(row, 'freezer')),
      isKidsMeal: type === 'kids',
      suitableForAges1to5: type === 'kids',
      storageDuration: col(row, 'shelf life').replace(/\s*\(draft\)/gi, ''),
      storageInstructions: [storageMethod, storageTemp && `Storage temperature: ${storageTemp}`]
        .filter(Boolean)
        .join('. '),
      reheatingInstructions: col(row, 'reheat'),
      cookingInstructions: [steps.length && `Method:\n${steps.join('\n')}`, `Chef notes:\n${notes.join('\n')}`]
        .filter(Boolean)
        .join('\n\n'),
      isPublished: /^(active|published|live|verified)/i.test(status),
      photoUrl: photosById.get(id) || col(row, 'photo', 'url'),
      ingredients,
      errors,
      isValid,
    });
  });

  const valid = dishes.filter((d) => d.isValid).length;
  return { dishes, summary: { total: dishes.length, valid, invalid: dishes.length - valid } };
}
