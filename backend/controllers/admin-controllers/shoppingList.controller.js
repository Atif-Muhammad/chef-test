const Visit = require('../../models/user-models/Visit');
const { withCurrentGroups, toClientList } = require('../../services/shared/shoppingGroups');
const { createNotification, templates: notiTemplates } = require('../../services/shared/notification.service');

// Once a list is shared, the client sees it, so a change they can see is a "Shopping List Updated" alert for them
const listSignature = (list = []) =>
  JSON.stringify(toClientList(list).map((i) => [i.name, Number(i.quantity), i.unit, i.packInfo || '', i.group || '', Boolean(i.isPantry), i.substitution || '', i.notes || '']));
/** Alerts the client when a list they can see has changed; returns whether it did. */
async function notifySharedListChange(visit, before) {
  if (!visit.shoppingListShared || visit.shoppingRequested || listSignature(before) === listSignature(visit.shoppingList)) return false;
  await createNotification(notiTemplates.clientShoppingListUpdated({ client: { _id: visit.userId }, visit })).catch((err) =>
    console.error('[NOTIFICATION ERROR] Failed to create list updated notification:', err.message)
  );
  return true;
}
exports.notifySharedListChange = notifySharedListChange;
const {
  generateShoppingListForVisit,
  combineMultipleVisitShoppingLists,
  mergeWithChefEdits,
} = require('../../services/shared/shoppingList.service');

exports.getVisitShoppingList = async (req, res, next) => {
  try {
    const visit = await Visit.findById(req.params.id)
      .populate('userId', 'name email phone location dietaryPreferences allergies dislikedIngredients specialRequests adultsCount childrenCount childrenAges')
      .populate('dishes.dishId', 'name photoUrl isTimeIntensive allergens');

    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    return res.json({
      visitId: visit._id,
      bookingNumber: visit.bookingNumber,
      visitDate: visit.visitDate,
      adults: visit.adults,
      children: visit.children,
      childrenAges: visit.childrenAges,
      guests: visit.guests,
      status: visit.status,
      arrivalWindow: visit.arrivalWindow,
      chefNotes: visit.chefNotes,
      specialRequests: visit.specialRequests,
      shoppingListShared: visit.shoppingListShared,
      shoppingRequested: visit.shoppingRequested,
      client: visit.userId,
      dishes: visit.toObject().dishes, // with the names recorded on the booking
      shoppingList: withCurrentGroups(visit.shoppingList),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Regenerates the shopping list using current dish definitions, family-adjusted ingredients,
 * master ingredients and each dish's servings, while preserving the chef's edits, substitutions and notes.
 */
exports.regenerateVisitShoppingList = async (req, res, next) => {
  try {
    const visit = await Visit.findById(req.params.id);
    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    // Each dish scaled by its own servings, respecting adjustedIngredients without altering master dishes;
    // the chef's edited and added lines, substitutions and notes are kept
    const freshSnapshot = await generateShoppingListForVisit(visit.dishes);
    const mergedList = mergeWithChefEdits(freshSnapshot, visit.shoppingList);

    const before = (visit.shoppingList || []).map((i) => (typeof i.toObject === 'function' ? i.toObject() : i));
    visit.shoppingList = mergedList;
    await visit.save();
    await notifySharedListChange(visit, before);

    return res.json({
      message: 'Shopping list successfully recalculated from recipes.',
      shoppingList: visit.shoppingList,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Updates shopping list items for this visit only without altering master dish recipe.
 */
exports.updateVisitShoppingList = async (req, res, next) => {
  try {
    const { shoppingList } = req.body;
    if (!Array.isArray(shoppingList)) {
      return res.status(400).json({ message: 'shoppingList must be an array of items.' });
    }

    const visit = await Visit.findById(req.params.id);
    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    // Lines the chef added or changed are marked as her adjustments, so a later recalculation keeps them
    const before = new Map((visit.shoppingList || []).map((i) => [String(i._id), i]));
    const sameLine = (a, b) =>
      b &&
      String(a.name || '').trim() === String(b.name || '').trim() &&
      Number(a.quantity) === Number(b.quantity) &&
      String(a.unit || '').trim() === String(b.unit || '').trim() &&
      String(a.packInfo || '').trim() === String(b.packInfo || '').trim();

    const listBefore = (visit.shoppingList || []).map((i) => (typeof i.toObject === 'function' ? i.toObject() : i));
    // Mutate the isolated snapshot on the visit document
    visit.shoppingList = shoppingList.map((item) => {
      const previous = item && item._id ? before.get(String(item._id)) : null;
      return {
        ...item,
        needsCheck: false, // saving the list means she has looked at it
        adminAdjustment: Boolean(item.adminAdjustment) || !sameLine(item, previous) || Boolean(previous && previous.adminAdjustment),
      };
    });
    await visit.save();
    await notifySharedListChange(visit, listBefore);

    return res.json({
      message: 'Shopping list updated for this booking.',
      shoppingList: visit.shoppingList,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Aggregates shopping lists across multiple selected visits for bulk purchasing (PRD § 18, 19).
 */
exports.getCombinedMultiVisitShoppingList = async (req, res, next) => {
  try {
    const { visitIds } = req.body;
    if (!Array.isArray(visitIds) || visitIds.length === 0) {
      return res.status(400).json({ message: 'visitIds array is required.' });
    }

    const visits = await Visit.find({ _id: { $in: visitIds } })
      .populate('userId', 'name email location')
      .populate('dishes.dishId', 'name photoUrl');

    const combinedList = await combineMultipleVisitShoppingLists(visits);

    return res.json({
      combinedShoppingList: combinedList,
      visitsCount: visits.length,
      visits: visits.map((v) => ({
        id: v._id,
        clientName: v.userId?.name,
        visitDate: v.visitDate,
        guests: v.guests,
      })),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Copies a shopping list snapshot from a previous visit into a target visit.
 * Enables quick prefill of customized ingredients, quantities, and substitutions.
 */
exports.copyShoppingListFromVisit = async (req, res, next) => {
  try {
    const { id } = req.params; // target visit ID
    const { sourceVisitId } = req.body;

    if (!sourceVisitId) {
      return res.status(400).json({ message: 'sourceVisitId is required.' });
    }

    const [targetVisit, sourceVisit] = await Promise.all([
      Visit.findById(id),
      Visit.findById(sourceVisitId),
    ]);

    if (!targetVisit) return res.status(404).json({ message: 'Target booking not found.' });
    if (!sourceVisit) return res.status(404).json({ message: 'Source booking not found.' });

    if (!Array.isArray(sourceVisit.shoppingList) || sourceVisit.shoppingList.length === 0) {
      return res.status(400).json({ message: 'Source booking has no shopping list items to copy.' });
    }

    // Clone items into the target visit
    targetVisit.shoppingList = withCurrentGroups(sourceVisit.shoppingList).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      packInfo: item.packInfo || '',
      group: item.group,
      isPantry: Boolean(item.isPantry),
      substitution: item.substitution || '',
      notes: item.notes || '',
      adminAdjustment: true,
    }));

    await targetVisit.save();

    return res.json({
      message: 'Shopping list successfully copied from a previous booking.',
      shoppingList: targetVisit.shoppingList,
      sourceVisitDate: sourceVisit.visitDate,
    });
  } catch (err) {
    next(err);
  }
};
