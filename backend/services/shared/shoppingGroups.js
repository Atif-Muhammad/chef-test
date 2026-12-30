/**
 * Shopping list sections in Chef Missy's wording (admin review v3, p. 6) and the name-based guesses used
 * while a master ingredient has no group or Check at Home setting of its own.
 * Keep SHOPPING_GROUPS in step with UI/src/utils/shopping.js.
 */
// Clients see only the names of this section (salt, pepper, spices, oils, sauces, condiments), never amounts
const NAMES_ONLY_GROUP = 'Sauces & Condiments';
const SHOPPING_GROUPS = [
  'Meat & Poultry', 'Fish & Seafood', 'Vegetables', 'Fruits & Herbs', 'Dairy & Eggs', 'Dry Goods', NAMES_ONLY_GROUP, 'Canned & Packaged Foods',
];
const DEFAULT_GROUP = 'Dry Goods';

const any = (words) => new RegExp(`\\b(${words})(s|es)?\\b`, 'i');

const SPICE = 'cumin|coriander|cinnamon|nutmeg|turmeric|ginger|fennel|pepper|cloves?|allspice|cardamom|paprika|chilli|chili|caraway|mustard|garlic|onion|fenugreek|mace';
// Salt, pepper, spices and oils: Check at Home, names only for clients
const SEASONING = [
  /\bsalt\b/, /\b(black|white|ground|pink) pepper(corns?)?\b|^pepper$|cayenne|peppercorns?/,
  /\b(olive|sunflower|vegetable|rapeseed|sesame|groundnut|coconut|avocado|neutral|frying|chilli) oil\b|^oil\b|\boil for\b/,
  /vinegar/, /soy sauce|tamari|worcestershire/, new RegExp(`\\bground (${SPICE})`), new RegExp(`\\b(${SPICE}) (seeds?|powder|flakes|sticks?|pods?|granules)`),
  /\bdried (mixed |italian )?(oregano|thyme|basil|mint|sage|rosemary|parsley|dill|bay|herbs|chilli)/, /paprika|turmeric|garam masala|curry powder|five[- ]spice|mixed spice/,
  /\bbay lea|ras el hanout|sumac|star anise|za'?atar|saffron|(vanilla|almond) (extract|essence|powder|paste|bean paste)/, /^(whole |ground )?(cumin|cinnamon|nutmeg|allspice)$/, /seasoning|spice mix/,
];
// Other basics most kitchens have: Check at Home, with amounts
const STAPLE = [/^(golden |white |light |dark |soft )*(caster |granulated |brown |muscovado )?sugar$/, /stock (powder|cube)|bouillon/, /baking powder|bicarbonate|baking soda|(?<!nutritional )\byeast\b/, /corn ?flour\b|corn ?starch/];
const SAUCE = /\bsauces?\b|ketchup|mayonnaise|\bmayo\b|sriracha|harissa|pesto|chutney|relish|\bmustard\b|(curry|chilli|tamarind|miso|rogan josh|gochujang) paste|\bmiso\b|gochujang|\bpickle\b|zhoug|molasses|mirin|doubanjiang|umami paste|dressing|horseradish/;
// Foods bought in oil or brine, not the oil itself
const IN_JAR = /\bin (extra[- ]virgin )?(olive |sunflower )?oil\b|\bin (brine|syrup|water|juice)\b/;
const PACKAGED = /\b(tin|tinned|canned|can|jar|jarred)\b|passata|(chopped|sun[- ]?dried) tomato|(tomato|pasta) sauce|tomato (paste|pur[ée]e)|coconut (milk|cream)|\b(stock|broth)\b|pastry|\bfilo\b|tortilla|flatbread|\b(tofu|tempeh)\b|\bolives?\b|\bcapers?\b|cornichon|gherkin|cooked .*(beans|chickpeas|lentils)|tahini|(peanut|almond|cashew|nut) butter|\b(wine|sherry|ale|beer)\b|pickled|kimchi|preserved lemon/;
const POULTRY_MEAT = any('chicken|beef|lamb|pork|mince|minced meat|sausage|chipolata|bacon|pancetta|ham|salami|turkey|duck|steak|chorizo|prosciutto|veal|meatball');
const FISH = any('salmon|cod|haddock|tuna|fish|prawn|shrimp|anchovy|anchovies|crab|mussel|squid|mackerel|sardine|trout|sea ?bass|scallop|seafood');
const DAIRY = /\b(milk|buttermilk|butter|ghee|cream|cr[èe]me fra[iî]che|yogh?urt|cheese|feta|parmesan|parmigiano|pecorino|mozzarella|burrata|halloumi|ricotta|mascarpone|cheddar|gruy[èe]re|gouda|paneer|labneh|kefir|quark|eggs?)\b/;
const NOT_DAIRY = /butter ?beans?|butter lettuce|butternut|cream of tartar|coconut (milk|cream)|egg noodles|milk chocolate|cream crackers/;
const DRY = /flour\b|focaccia|ciabatta|toast\b|starch|powder|flakes|seeds?\b|\bdried\b|\bdry\b|noodle|pasta|rice\b|breadcrumb|\bbread\b|crisps|chocolate|quinoa|polenta|semolina|\boats?\b|\b(pine |cashew |mixed )?nuts?\b|(wal|hazel|pea)nuts?\b|syrup|jam\b|vermicelli|\bsugar\b(?! snap)|popcorn/;
const FRUIT_HERB = any(
  'curry leaves|parsley|coriander|basil|mint|dill|chive|thyme|rosemary|sage|tarragon|oregano|cress|lemongrass|marjoram|chervil|herb|lemon|lime|orange|apple|banana|plum|avocado|berry|berries|strawberry|strawberries|blueberry|blueberries|raspberry|raspberries|blackberry|blackberries|cherry|cherries|pomegranate|clementine|mango|mangoes|pear|grape|peach|apricot|nectarine|pineapple|melon|watermelon|fig|kiwi|rhubarb|grapefruit|fruit'
);
const VEGETABLE = any(
  'onion|garlic|ginger|tomato|potato|carrot|leek|celery|celeriac|pepper|chilli|chillies|chili|jalape[nñ]o|galangal|watercress|courgette|zucchini|aubergine|eggplant|squash|pumpkin|spinach|kale|chard|lettuce|rocket|cabbage|broccoli|tenderstem|cauliflower|mushroom|shiitake|green beans|runner beans|broad beans|fine beans|pea|mangetout|cucumber|beetroot|beet|fennel|asparagus|pak choi|bok choy|shallot|parsnip|kohlrabi|radicchio|chicory|sprout|beansprout|greens|cavolo nero|sweetcorn|corn|radish|artichoke|okra|turnip|swede|salad|edamame'
);
// Never bought: left off the shopping list entirely
const NOT_BOUGHT = /^(boiling |hot |cold |warm )?water\b|\bcooking water\b|\bwater for\b|^ice\b/i;

const matches = (list, name) => list.some((re) => re.test(name));

/** Section of one plain name, or null when nothing fits. */
function groupOf(n) {
  if (/pomegranate seeds/.test(n)) return 'Fruits & Herbs';
  const inJar = IN_JAR.test(n);
  if (!inJar && matches(SEASONING, n)) return NAMES_ONLY_GROUP;
  if (FISH.test(n) && !/\bsauce\b/.test(n)) return inJar || /\btin/.test(n) ? 'Canned & Packaged Foods' : 'Fish & Seafood';
  if (inJar || PACKAGED.test(n)) return 'Canned & Packaged Foods';
  if (SAUCE.test(n)) return NAMES_ONLY_GROUP;
  if (POULTRY_MEAT.test(n)) return 'Meat & Poultry';
  if (DAIRY.test(n) && !NOT_DAIRY.test(n)) return 'Dairy & Eggs';
  if (DRY.test(n)) return DEFAULT_GROUP;
  if (VEGETABLE.test(n)) return 'Vegetables';
  if (FRUIT_HERB.test(n)) return 'Fruits & Herbs';
  return /\bleaves\b|vegetable/.test(n) ? 'Vegetables' : null;
}

// "Butter or olive oil" is sorted by its first choice; "olive or rapeseed oil" needs the whole name
function mainChoice(name) {
  const n = String(name || '').toLowerCase().trim();
  const first = n.split(/ or |\//)[0].trim();
  return /^(olive|sunflower|vegetable)$/.test(first) || /seeds$/.test(n) || !groupOf(first) ? n : first;
}

/** Best guess of the section from an ingredient name. */
const guessGroup = (name) => groupOf(mainChoice(name)) || DEFAULT_GROUP;

/** Best guess whether most kitchens already have it (listed under Check at Home). */
function guessPantry(name) {
  const n = mainChoice(name);
  return !IN_JAR.test(n) && (matches(SEASONING, n) || matches(STAPLE, n));
}

/** Group and Check at Home flag for a master ingredient (explicit settings win over guesses). */
function classifyIngredient(name, master) {
  const set = master && SHOPPING_GROUPS.includes(master.category) ? master.category : null;
  const isTinUnit = master && (master.shoppingUnit === 'tin' || master.shoppingUnit === 'pack');
  const group = set || (isTinUnit ? 'Canned & Packaged Foods' : guessGroup(name || master?.name));
  const isPantry = master && typeof master.isPantry === 'boolean' ? master.isPantry : guessPantry(name || master?.name);
  return { group, isPantry };
}

/** Saved list lines whose section is from the earlier grouping, moved to today's sections. */
const withCurrentGroups = (list = []) =>
  (list || []).map((item) => {
    const line = typeof item.toObject === 'function' ? item.toObject() : { ...item };
    return SHOPPING_GROUPS.includes(line.group) ? line : { ...line, group: guessGroup(line.name) };
  });

/** What a client may see of a list: no chef-only fields, and names only for seasonings, sauces and condiments. */
const toClientList = (list) =>
  withCurrentGroups(list).map(({ needsCheck, adminAdjustment, need, ...line }) =>
    line.group === NAMES_ONLY_GROUP ? { ...line, quantity: 0, unit: '', packInfo: '' } : line
  );

const isNotBought = (name) => NOT_BOUGHT.test(String(name || '').trim());

module.exports = {
  SHOPPING_GROUPS,
  NAMES_ONLY_GROUP,
  DEFAULT_GROUP,
  guessGroup,
  guessPantry,
  classifyIngredient,
  withCurrentGroups,
  toClientList,
  isNotBought,
};
