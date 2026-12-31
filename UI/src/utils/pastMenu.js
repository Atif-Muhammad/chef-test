import { BATCH, clampServings, dishServings } from './shopping';

/**
 * Splits a past menu into dishes that can go on a new one and the names of those that can't any more
 * (hidden or deleted since, or a custom dish made for that menu).
 */
export function reusableMenu(visit) {
  const available = [];
  const unavailable = [];
  (visit?.dishes || []).forEach((item) => {
    const dish = item.dishId && typeof item.dishId === 'object' ? item.dishId : null;
    if (dish?._id && dish.isPublished !== false) available.push({ dish, servings: dish.isBatch ? BATCH : clampServings(dishServings(item, visit)) });
    else unavailable.push(dish?.name || 'A dish');
  });
  return { available, unavailable };
}

/** Link target for a dish on a menu; none when clients can't open it. */
export const dishLinkId = (dish) => (dish?._id && dish.isPublished !== false ? dish._id : null);
