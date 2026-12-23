/**
 * Client shopping list sections (Chef Missy's wording, admin review p. 8) and the name-based guesses
 * used while a master ingredient has no group or pantry setting of its own.
 */
const SHOPPING_GROUPS = ['Meat & Fish', 'Fruit & Veg', 'Herbs & Eggs', 'Liquids & Dry Goods', 'Tins & Packs', 'Frozen'];
const DEFAULT_GROUP = 'Liquids & Dry Goods';

// Older admin categories, mapped to the client sections
const LEGACY_CATEGORY_GROUP = {
  produce: 'Fruit & Veg',
  'meat & poultry': 'Meat & Fish',
  seafood: 'Meat & Fish',
  dairy: 'Liquids & Dry Goods',
  frozen: 'Frozen',
  'grains & pasta': 'Liquids & Dry Goods',
  'herbs & spices': 'Herbs & Eggs',
  'oils & vinegars': 'Liquids & Dry Goods',
};

const has = (name, words) => words.some((w) => new RegExp(`\\b${w}`, 'i').test(name));

const PROCESSED = ['ground', 'dried', 'dry', 'powder', 'flakes', 'seeds', 'paste', 'jam', 'sauce', 'ketchup', 'stock', 'juice', 'zest', 'oil', 'vinegar', 'chutney', 'pickle', 'syrup'];
const TIN_WORDS = ['tin', 'tinned', 'canned', 'can', 'jar', 'jarred', 'passata', 'chopped tomatoes', 'coconut milk', 'in olive oil', 'in oil', 'in brine', 'in syrup', 'puff pastry', 'filo', 'tortilla', 'flatbread', 'cooked .*beans', 'cooked chickpeas', 'cooked lentils', 'cooked black beans'];
const MEAT_FISH = ['chicken', 'beef', 'lamb', 'pork', 'mince', 'minced', 'sausage', 'chipolata', 'bacon', 'pancetta', 'ham', 'salami', 'turkey', 'duck', 'salmon', 'cod', 'haddock', 'tuna', 'fish', 'prawn', 'shrimp', 'anchov', 'crab', 'mussel', 'squid', 'steak', 'chorizo'];
const HERBS = ['parsley', 'coriander', 'basil', 'mint', 'dill', 'chive', 'thyme', 'rosemary', 'sage', 'tarragon', 'oregano', 'cress', 'lemongrass'];
const FRUIT_VEG = [
  'onion', 'garlic', 'ginger', 'tomato', 'potato', 'carrot', 'leek', 'celery', 'bell pepper', 'sweet pepper', 'red pepper', 'chilli', 'chillies',
  'courgette', 'aubergine', 'squash', 'pumpkin', 'spinach', 'kale', 'chard', 'lettuce', 'rocket', 'leaves', 'cabbage', 'broccoli', 'cauliflower',
  'mushroom', 'green beans', 'runner beans', 'broad beans', 'peas', 'lemon', 'lime', 'orange', 'apple', 'banana', 'plum', 'avocado', 'cucumber',
  'beetroot', 'beets', 'fennel', 'asparagus', 'pak choi', 'shallot', 'berries', 'berry', 'pomegranate', 'clementine', 'parsnip', 'kohlrabi',
  'radicchio', 'chicory', 'sprouts', 'greens', 'cavolo nero', 'sweetcorn', 'corn', 'cherries', 'mango', 'pear', 'grape', 'radish', 'herbs',
];
const SPICES = '(cumin|coriander|cinnamon|nutmeg|turmeric|ginger|fennel|pepper|cloves|allspice|cardamom|paprika|chilli|caraway|mustard)';
const PANTRY = [
  /\bsalt\b/, /\b(black|white|ground) pepper\b|^pepper$|cayenne/, /^(golden |white |light |dark )?(caster |granulated |brown |muscovado )?sugar$/,
  /\b(olive|sunflower|vegetable|rapeseed|sesame|groundnut|coconut) oil\b|^oil\b|\boil for\b/, /vinegar/, /soy sauce|tamari/, /worcestershire/,
  /stock (powder|cube)|bouillon/, new RegExp(`\\bground ${SPICES}`), new RegExp(`\\b${SPICES} (seeds|powder|flakes)`),
  /\bdried (oregano|thyme|basil|mint|sage|rosemary|parsley|herbs|chilli)/, /chilli flakes|paprika|turmeric|garam masala|curry powder/,
  /\bbay lea|ras el hanout|sumac|star anise|baking powder|bicarbonate|\byeast\b|vanilla extract|cornflour/, /^(ground )?(cumin|cinnamon|nutmeg)$/,
];
// Never bought: left off the shopping list entirely
const NOT_BOUGHT = /^(boiling |hot |cold |warm )?water\b|\bcooking water\b|\bwater for\b|^ice\b/i;

function legacyGroup(category) {
  if (!category) return null;
  if (SHOPPING_GROUPS.includes(category)) return category;
  return LEGACY_CATEGORY_GROUP[String(category).toLowerCase()] || null;
}

/** Best guess of a client section from an ingredient name. */
function guessGroup(name = '') {
  const n = String(name).toLowerCase();
  if (/^frozen\b/.test(n)) return 'Frozen';
  if (has(n, TIN_WORDS)) return 'Tins & Packs';
  if (/\b(stock|broth|sauce|paste|purée|puree|oil|vinegar)\b|purée|puree/.test(n)) return DEFAULT_GROUP;
  if (has(n, MEAT_FISH)) return 'Meat & Fish';
  if (/\beggs?\b|egg yolk|egg white/.test(n) && !/eggplant/.test(n)) return 'Herbs & Eggs';
  if (has(n, HERBS) && !has(n, PROCESSED)) return 'Herbs & Eggs';
  if (has(n, FRUIT_VEG) && !has(n, PROCESSED) && !/black pepper|cayenne/.test(n)) return 'Fruit & Veg';
  return DEFAULT_GROUP;
}

/** Best guess whether an ingredient is a pantry staple. */
function guessPantry(name = '') {
  const n = String(name).toLowerCase();
  if (/^(extra[- ]virgin )?olive oil\b.*(serve|serving)/.test(n)) return true;
  if (/\bin (extra[- ]virgin )?(olive )?oil\b|\bin brine\b/.test(n)) return false; // tinned or jarred goods
  return PANTRY.some((re) => re.test(n));
}

/** Group and pantry flag for a master ingredient (explicit settings win over guesses). */
function classifyIngredient(name, master) {
  const isTinUnit = master && (master.shoppingUnit === 'tin' || master.shoppingUnit === 'pack');
  const group = (master && legacyGroup(master.category)) || (isTinUnit ? 'Tins & Packs' : guessGroup(name || master?.name));
  const isPantry = master && typeof master.isPantry === 'boolean' ? master.isPantry : guessPantry(name || master?.name);
  return { group, isPantry };
}

const isNotBought = (name) => NOT_BOUGHT.test(String(name || '').trim());

module.exports = {
  SHOPPING_GROUPS,
  DEFAULT_GROUP,
  guessGroup,
  guessPantry,
  classifyIngredient,
  legacyGroup,
  isNotBought,
};
