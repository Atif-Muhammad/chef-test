/**
 * A booking keeps its dishes as they were recorded: the dish name saved at the time, and allergens the chef
 * set for that booking. Applied whenever a Visit is turned into plain data, so a dish that is later renamed,
 * hidden or deleted never changes old menus.
 */
function applyRecordedDishes(doc, ret) {
  if (!Array.isArray(ret.dishes) || !doc.populated || !doc.populated('dishes.dishId')) return ret;
  ret.dishes = ret.dishes.map((item) => {
    const override = Array.isArray(item.allergens) ? { allergens: item.allergens } : {};
    if (!item.dishId) {
      // Deleted from the catalogue: no _id, so nothing links to it or adds it to a new menu
      return { ...item, dishId: { name: item.dishName || 'Dish no longer available', isPublished: false, isDeleted: true, ...override } };
    }
    return { ...item, dishId: { ...item.dishId, name: item.dishName || item.dishId.name, ...override } };
  });
  return ret;
}

module.exports = { applyRecordedDishes };
