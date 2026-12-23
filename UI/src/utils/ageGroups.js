// Kids dish age groups (Chef Missy's admin review: 1–2, 3–5 and 6+ years; 6+ replaced the earlier 6–12).
// Keep in step with AGE_GROUPS in backend/models/shared/Dish.js.
export const AGE_GROUPS = [
  { value: '1-2', label: '1–2 yrs' },
  { value: '3-5', label: '3–5 yrs' },
  { value: '6+', label: '6+ yrs' },
];

export const dishAgeGroups = (dish) => (Array.isArray(dish?.ageGroups) ? dish.ageGroups : []);

/** "Ages 1–2, 3–5" for a tagged dish, '' otherwise. */
export function ageLabel(dish) {
  const groups = dishAgeGroups(dish);
  if (!groups.length) return '';
  return `Ages ${AGE_GROUPS.filter((g) => groups.includes(g.value)).map((g) => g.label.replace(' yrs', '')).join(', ')}`;
}

/** No groups chosen = All Ages (every Kids dish). Otherwise the dish needs at least one chosen group. */
export const matchesAgeFilter = (dish, selected = []) =>
  selected.length === 0 || dishAgeGroups(dish).some((g) => selected.includes(g));

/** Small green label used on dish cards and lists. */
export const AGE_BADGE_STYLE = {
  fontSize: '0.66rem',
  padding: '1px 6px',
  borderRadius: '3px',
  backgroundColor: '#ecfdf5',
  color: '#065f46',
  border: '1px solid #a7f3d0',
  fontWeight: 600,
  whiteSpace: 'nowrap',
};
