// Keep in step with backend/utils/allergens.js (backend: npm run check:allergens compares both).
// Allergies are typed freely by clients ("severe nut allergy"), so each one is recognised by keyword.
// Shellfish covers crustaceans and molluscs. Wheat and Gluten stay separate, as Chef Missy asked.
const KEYWORDS = {
  soya: /\bsoy|tofu|edamame/,
  milk: /milk|dairy|lactose/,
  crustaceans: /shellfish|crustacean|prawn|shrimp|crab|lobster|langoustine|crayfish/,
  molluscs: /shellfish|mollus[ck]|mussel|oyster|squid|clam|scallop|octopus/,
  fish: /\bfish|salmon|tuna|\bcod\b|anchov/,
  eggs: /\beggs?\b/,
  peanuts: /peanut|\bnuts?\b/,
  'tree nuts': /treenut|\bnuts?\b|almond|walnut|cashew|hazelnut|pistachio|pecan|macadamia/,
  gluten: /gluten|coeliac|celiac/,
  wheat: /wheat/,
  sesame: /sesame|tahini/,
  celery: /celer(y|iac)/,
  mustard: /mustard/,
  sulphites: /sul(ph|f)/,
  lupin: /lupin/,
};

function allergenGroups(name) {
  const text = String(name || '')
    .toLowerCase()
    .trim()
    .replace(/shell[ -]fish/g, 'shellfish')
    .replace(/\b(tree|pine|brazil)[ -]?nuts?\b/g, 'treenut');
  const groups = Object.keys(KEYWORDS).filter((group) => KEYWORDS[group].test(text));
  return groups.length || !text ? groups : [text];
}

/** True when a client allergy (or excluded allergen) covers an allergen on a dish. */
export function allergensMatch(a, b) {
  const groups = allergenGroups(b);
  return allergenGroups(a).some((group) => groups.includes(group));
}

/** Same allergen under another name: Soy = Soya, Dairy = Milk. Used to list each allergen once. */
export function allergenId(name) {
  const text = String(name || '').toLowerCase().trim();
  if (/^soy(a|a? ?beans?)?$/.test(text)) return 'soya';
  return text === 'dairy' ? 'milk' : text;
}

/** Names with repeats of the same allergen removed; the first spelling wins. */
export const uniqueAllergens = (names) =>
  names.filter((name, i) => name && names.findIndex((other) => allergenId(other) === allergenId(name)) === i);
