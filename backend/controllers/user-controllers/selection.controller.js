const { isSlotBookable, slotFromWindow } = require('../../utils/bookingWindow');
const Visit = require('../../models/user-models/Visit');
const Dish = require('../../models/shared/Dish');
const User = require('../../models/user-models/User');
const { generateShoppingListForVisit, rebuildShoppingList, MIN_SERVINGS, MAX_SERVINGS } = require('../../services/shared/shoppingList.service');
const {
  sendSubmissionConfirmation,
  sendAdminNewOrderAlert,
  sendAdminMenuChanged,
  sendAdminChangeRequest,
  sendAdminDateRequest,
} = require('../../services/shared/email.service');

/**
 * What a client changed when re-submitting a menu they had already sent, in plain words for Chef Missy.
 * `before` is a snapshot of the booking taken before it was overwritten.
 */
async function describeMenuChanges(before, visit, dishMap) {
  const changes = [];
  const prev = new Map(before.dishes.map((d) => [String(d.dishId), d.servings]));
  const next = new Map(visit.dishes.map((d) => [String(d.dishId), d.servings]));
  const removedIds = [...prev.keys()].filter((id) => !next.has(id));
  const removedNames = removedIds.length
    ? (await Dish.find({ _id: { $in: removedIds } }).select('name').lean()).map((d) => d.name)
    : [];
  const nameOf = (id) => dishMap.get(id)?.name || 'a dish';
  for (const [id, servings] of next) {
    if (!prev.has(id)) changes.push(`Added ${nameOf(id)} (${servings} servings)`);
    else if (prev.get(id) !== servings) changes.push(`${nameOf(id)}: ${prev.get(id) || '?'} → ${servings} servings`);
  }
  removedNames.forEach((n) => changes.push(`Removed ${n}`));
  if (before.visitDate && new Date(before.visitDate).toDateString() !== new Date(visit.visitDate).toDateString()) {
    changes.push(`Date moved to ${new Date(visit.visitDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`);
  }
  if ((before.arrivalWindow || '') !== (visit.arrivalWindow || '')) changes.push(`Time slot: ${visit.arrivalWindow || 'not set'}`);
  if (Boolean(before.shoppingRequested) !== Boolean(visit.shoppingRequested)) {
    changes.push(visit.shoppingRequested ? 'Now asks you to shop (+AED 50)' : 'No longer asks you to shop');
  }
  if ((before.specialRequests || '') !== (visit.specialRequests || '')) changes.push('Special requests updated');
  return changes.length ? changes : ['Re-submitted with no changes'];
}
const { checkAllergyConflicts } = require('../../services/shared/allergyFlag.service');
const { createNotification, templates: notiTemplates } = require('../../services/shared/notification.service');
const { getAppSettings, whatsappLink } = require('../../services/shared/appSettings.service');
const { withinNotice, POLICY_TEXT } = require('../../utils/visitPolicy');
const { isMenuSubmitted } = require('../../utils/menuState');

const contactMessage = (link) =>
  link ? 'Please contact Chef Missy on WhatsApp to arrange a date.' : 'Please contact Chef Missy to arrange a date.';

// Helper to calculate date range across UTC and local timezones
function getDateBounds(dateStr) {
  if (typeof dateStr === 'string' && dateStr.includes('-')) {
    const [y, m, d] = dateStr.split('T')[0].split('-').map(Number);
    const utcStart = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
    const utcEnd = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));
    const localStart = new Date(y, m - 1, d, 0, 0, 0, 0);
    const localEnd = new Date(y, m - 1, d, 23, 59, 59, 999);
    return {
      start: new Date(Math.min(utcStart.getTime(), localStart.getTime())),
      end: new Date(Math.max(utcEnd.getTime(), localEnd.getTime())),
    };
  }
  const d = new Date(dateStr);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return { start, end };
}

exports.createVisitSelection = async (req, res, next) => {
  try {
    const {
      visitId,
      visitDate,
      arrivalWindow = '',
      adults = 2,
      children = 0,
      childrenAges = '',
      specialRequests = '',
      notes = '',
      servings,
      shoppingRequested = false,
      dishes,
    } = req.body;

    let targetVisit = null;
    let parsedDate = null;

    if (visitId) {
      targetVisit = await Visit.findOne({ _id: visitId, userId: req.user.id });
      if (!targetVisit) {
        return res.status(404).json({ message: 'Reserved booking not found.' });
      }
      parsedDate = visitDate ? new Date(visitDate) : targetVisit.visitDate;
    } else {
      if (!visitDate) {
        return res.status(400).json({ message: 'Please select a date.' });
      }
      parsedDate = new Date(visitDate);
      // Also lookup existing visit by date for this user
      const { start, end } = getDateBounds(visitDate);
      targetVisit = await Visit.findOne({
        userId: req.user.id,
        visitDate: { $gte: start, $lte: end },
        status: { $ne: 'cancelled' },
      });
    }

    // Booking-requests switch: while off, clients plan only on a date Chef Missy reserved (invitation link)
    // or on a booking they already have; a brand-new date needs her first
    const settings = await getAppSettings();
    if (!targetVisit) {
      if (!settings.allowDateRequests) {
        const link = whatsappLink(settings.whatsappNumber);
        return res.status(409).json({ message: contactMessage(link), code: 'DATE_REQUESTS_OFF', whatsappLink: link, field: 'visitDate' });
      }
    }

    if (targetVisit && !['pending', 'confirmed'].includes(targetVisit.status)) {
      return res.status(409).json({ message: `This menu is ${targetVisit.status} and can no longer be changed.` });
    }

    // One submission per booking: afterwards the client asks for changes from the menu page
    if (isMenuSubmitted(targetVisit)) {
      return res.status(409).json({
        message: 'This menu was already submitted. To change it, open the menu and use "Request a change".',
        code: 'ALREADY_SUBMITTED',
      });
    }

    // The date and time are Chef Missy's on bookings she reserved, and on every booking while date requests are
    // off: whatever the client sends, the booking keeps its own. An open time ("to be confirmed") can be filled in.
    let slot = arrivalWindow;
    if (targetVisit && (targetVisit.scheduledByAdmin || !settings.allowDateRequests)) {
      parsedDate = targetVisit.visitDate;
      const fixed = String(targetVisit.arrivalWindow || '').trim();
      if (fixed && !/confirm|tbd|pending/i.test(fixed)) slot = fixed;
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (isNaN(parsedDate.getTime()) || parsedDate < todayStart) {
      return res.status(400).json({ message: 'Please select a valid future date.' });
    }

    // 48-hour rule against the chosen slot's start in Dubai time (relaxed if Chef Missy scheduled the date herself)
    if (!isSlotBookable(parsedDate, slot) && (!targetVisit || !targetVisit.scheduledByAdmin)) {
      return res.status(400).json({
        message: 'Please select a date and time slot at least 48 hours in advance.',
      });
    }

    const adultsNum = Math.max(1, parseInt(adults, 10) || 2);
    const childrenNum = Math.max(0, parseInt(children, 10) || 0);

    if (!Array.isArray(dishes) || dishes.length === 0) {
      return res.status(400).json({ message: 'At least one dish must be selected.' });
    }

    // Servings: a starting number for the menu, then each dish 2-6 on its own
    const readServings = (value, fallback) => {
      if (value === undefined || value === null || value === '') return fallback;
      const n = Number(value);
      return Number.isInteger(n) ? n : NaN;
    };
    const startingServings = readServings(servings, MIN_SERVINGS);
    const dishServings = dishes.map((d) => readServings(d && d.servings, startingServings));
    const allServings = [startingServings, ...dishServings];
    if (allServings.some((n) => Number.isNaN(n))) {
      return res.status(400).json({ message: 'Servings must be a whole number.', field: 'servings' });
    }
    if (allServings.some((n) => n > MAX_SERVINGS)) {
      return res.status(400).json({
        message: `For more than ${MAX_SERVINGS} servings, please contact Chef Missy.`,
        field: 'servings',
      });
    }
    if (allServings.some((n) => n < MIN_SERVINGS)) {
      return res.status(400).json({ message: `Minimum ${MIN_SERVINGS} servings per dish.`, field: 'servings' });
    }
    const guestsNum = startingServings;

    // Maximum 7 dishes total limit per visit (Requirement 2 & 14)
    if (dishes.length > 7) {
      return res.status(400).json({
        message: `Maximum 7 dishes allowed per menu. (Selected: ${dishes.length})`,
      });
    }

    const dishIds = dishes.map((d) => d.dishId);
    // Dishes already on this booking stay allowed even if hidden: custom dishes Chef Missy added, or ones
    // unpublished since
    const alreadyOn = new Map((targetVisit?.dishes || []).map((d) => [String(d.dishId), d.toObject()]));
    const dbDishes = await Dish.find({
      _id: { $in: dishIds },
      $or: [{ isPublished: true }, { _id: { $in: [...alreadyOn.keys()] } }],
    });

    if (dbDishes.length !== dishIds.length) {
      return res.status(400).json({ message: 'One or more selected dishes are invalid or unpublished.' });
    }

    const dishMap = new Map(dbDishes.map((d) => [d._id.toString(), d]));

    // Maximum 2 time-intensive dishes (30+ min prep) limit per visit (Requirement 2 & 15)
    let timeIntensiveCount = 0;
    for (const item of dishes) {
      const dbDish = dishMap.get(item.dishId.toString());
      if (dbDish && dbDish.isTimeIntensive) {
        timeIntensiveCount++;
      }
    }

    if (timeIntensiveCount > 2) {
      return res.status(400).json({
        message: `Maximum 2 time-intensive dishes (30+ min prep) allowed per menu. (Selected: ${timeIntensiveCount})`,
      });
    }

    const visitDishes = dishes.map((d, i) => ({
      dishId: d.dishId,
      course: dishMap.get(d.dishId.toString()).type || 'main',
      servings: dishServings[i],
      // Chef Missy's own changes to a dish survive a re-submission
      ...(({ dishName, adjustedIngredients, allergens, customNotes } = {}) => ({ dishName, adjustedIngredients, allergens, customNotes }))(
        alreadyOn.get(String(d.dishId))
      ),
    }));

    // Isolated shopping list snapshot, each dish scaled by its own servings; her list edits are kept
    const shoppingListSnapshot = alreadyOn.size
      ? await rebuildShoppingList([...alreadyOn.values()], visitDishes, targetVisit.shoppingList)
      : await generateShoppingListForVisit(visitDishes);

    // Snapshot before overwriting: a booking that already had dishes is a menu CHANGE, not a new menu
    const before =
      targetVisit && Array.isArray(targetVisit.dishes) && targetVisit.dishes.length > 0
        ? {
            dishes: targetVisit.dishes.map((d) => ({ dishId: d.dishId, servings: d.servings })),
            visitDate: targetVisit.visitDate,
            arrivalWindow: targetVisit.arrivalWindow,
            shoppingRequested: targetVisit.shoppingRequested,
            specialRequests: targetVisit.specialRequests,
          }
        : null;

    let visit;
    if (targetVisit) {
      if (parsedDate) {
        targetVisit.visitDate = parsedDate;
      }
      targetVisit.adults = adultsNum;
      targetVisit.children = childrenNum;
      targetVisit.childrenAges = childrenAges.trim();
      targetVisit.guests = guestsNum;
      if (slot && slot.trim()) {
        targetVisit.arrivalWindow = slot.trim();
      }
      targetVisit.specialRequests = specialRequests.trim() || notes.trim();
      targetVisit.notes = notes.trim();
      targetVisit.dishes = visitDishes;
      targetVisit.shoppingList = shoppingListSnapshot;
      targetVisit.shoppingRequested = shoppingRequested === true;
      targetVisit.shoppingListShared = false; // back to review: private again until she approves
      targetVisit.status = 'pending';
      targetVisit.submittedAt = new Date();
      targetVisit.reminderSent = false;
      await targetVisit.save();
      visit = targetVisit;
    } else {
      visit = await Visit.create({
        userId: req.user.id,
        visitDate: parsedDate,
        adults: adultsNum,
        children: childrenNum,
        childrenAges: childrenAges.trim(),
        guests: guestsNum,
        arrivalWindow: (slot || '').trim(),
        specialRequests: specialRequests.trim() || notes.trim(),
        notes: notes.trim(),
        preparedBy: 'Chef Missy',
        dishes: visitDishes,
        shoppingList: shoppingListSnapshot,
        shoppingRequested: shoppingRequested === true,
        status: 'pending',
        submittedAt: new Date(),
        reminderSent: false,
      });
    }

    // Allergy conflict check
    const user = await User.findById(req.user.id);
    const allergyWarnings = checkAllergyConflicts(
      dbDishes.map((d) => ({ _id: d._id, name: d.name, allergens: alreadyOn.get(String(d._id))?.allergens || d.allergens })),
      user ? user.allergies : []
    );

    // Emails + notifications are awaited (in parallel) so they finish before the response on serverless hosts;
    // each failure is only logged and never fails the submission.
    const changes = before ? await describeMenuChanges(before, visit, dishMap) : null;
    if (user) {
      const emailDishes = visitDishes.map((d) => ({
        name: dishMap.get(d.dishId.toString()).name,
        course: d.course,
        servings: d.servings,
      }));
      await Promise.all([
        sendSubmissionConfirmation(user, visit, emailDishes).catch((err) =>
          console.error('[EMAIL ERROR] Failed to send confirmation email:', err.message)
        ),
        // Chef Missy: "new menu" the first time, "menu changed" (with what changed) on a re-submission
        ...(changes
          ? [
              sendAdminMenuChanged({ client: user, visit, dishes: emailDishes, changes }).catch((err) =>
                console.error('[EMAIL ERROR] Failed to send admin menu changed email:', err.message)
              ),
              createNotification(notiTemplates.adminMenuChanged({ client: user, visit, changes })).catch((err) =>
                console.error('Failed to create admin menu changed notification:', err.message)
              ),
            ]
          : [
              sendAdminNewOrderAlert(user, visit, emailDishes).catch((err) =>
                console.error('[EMAIL ERROR] Failed to send admin new order email:', err.message)
              ),
              createNotification(notiTemplates.adminNewOrder({ client: user, visit, dishes })).catch((err) =>
                console.error('Failed to create admin order notification:', err.message)
              ),
            ]),
        createNotification(notiTemplates.clientOrderSubmitted({ client: user, visit })).catch((err) =>
          console.error('Failed to create client order notification:', err.message)
        ),
      ]);
    }

    return res.status(201).json({
      visit: toClientVisit(visit),
      allergyWarnings,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Client-safe view of a visit: the shopping list stays hidden until Chef Missy shares it, and per-dish
 * recipe adjustments (exact ingredient quantities) and the chef's private notes never leave the admin side.
 */
function toClientVisit(visit) {
  if (!visit) return visit;
  const obj = typeof visit.toObject === 'function' ? visit.toObject() : { ...visit };
  if (!obj.shoppingListShared) delete obj.shoppingList;
  else obj.shoppingList = (obj.shoppingList || []).map(({ needsCheck, adminAdjustment, ...rest }) => rest);
  if (Array.isArray(obj.dishes)) {
    obj.dishes = obj.dishes.map(({ adjustedIngredients, customNotes, ...rest }) => rest);
  }
  return obj;
}

exports.getVisitHistory = async (req, res, next) => {
  try {
    const isPaginated = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = { userId: req.user.id };
    const total = await Visit.countDocuments(query);

    let findQuery = Visit.find(query)
      .sort({ visitDate: -1 })
      .populate({
        path: 'dishes.dishId',
        select: 'name description photoUrl cuisineTags dietaryTags allergens type isTimeIntensive spiceLevel ageGroups isPublished',
      });

    if (isPaginated) {
      findQuery = findQuery.skip(skip).limit(limit);
    }

    const visits = await findQuery.select(
      '_id bookingNumber visitDate adults children guests arrivalWindow status dishes chefNotes notes specialRequests cancellationReason cancelledBy shoppingRequested shoppingListShared changeRequests scheduledByAdmin submittedAt createdAt'
    );

    return res.json({
      visits: visits.map(toClientVisit),
      total,
      page: isPaginated ? page : 1,
      hasMore: isPaginated ? skip + visits.length < total : false,
    });
  } catch (err) {
    next(err);
  }
};

exports.getVisitByDate = async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ message: 'Date parameter is required.' });
    }

    const { start, end } = getDateBounds(date);
    const visit = await Visit.findOne({
      userId: req.user.id,
      visitDate: { $gte: start, $lte: end },
      status: { $ne: 'cancelled' },
    }).populate({
      path: 'dishes.dishId',
      select: 'name description photoUrl cuisineTags dietaryTags allergens type isTimeIntensive spiceLevel ageGroups isPublished',
    });

    if (!visit) {
      return res.json({ visit: null, isPartial: false, isPast: false });
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const isPast = new Date(visit.visitDate) < todayStart;

    const hasDishes = Array.isArray(visit.dishes) && visit.dishes.length > 0;
    const hasWindow = Boolean(
      visit.arrivalWindow &&
      !visit.arrivalWindow.toLowerCase().includes('confirm') &&
      !visit.arrivalWindow.toLowerCase().includes('tbd') &&
      visit.arrivalWindow.trim().length > 0
    );
    const isPartial = Boolean(
      !hasDishes ||
      !hasWindow ||
      (visit.scheduledByAdmin && visit.status === 'pending' && !hasDishes)
    );

    return res.json({
      visit: toClientVisit(visit),
      isPartial,
      isPast,
    });
  } catch (err) {
    next(err);
  }
};

exports.getVisitById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const visit = await Visit.findOne({ _id: id, userId: req.user.id }).populate({
      path: 'dishes.dishId',
      select: 'name description photoUrl cuisineTags dietaryTags allergens type isTimeIntensive spiceLevel ageGroups isPublished',
    });

    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    return res.json({ visit: toClientVisit(visit) });
  } catch (err) {
    next(err);
  }
};

/**
 * Booking settings the planner needs: whether clients may pick their own date, how to reach Chef Missy,
 * and the change/cancellation policy.
 */
exports.getBookingConfig = async (req, res, next) => {
  try {
    const settings = await getAppSettings();
    return res.json({
      allowDateRequests: settings.allowDateRequests,
      whatsappLink: whatsappLink(settings.whatsappNumber),
      policyText: POLICY_TEXT,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * "Request a change" on a submitted menu: a short message to Chef Missy (in-app alert for her).
 */
exports.requestVisitChange = async (req, res, next) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ message: 'Please tell Chef Missy what you would like to change.', field: 'message' });
    }
    if (message.length > 500) {
      return res.status(400).json({ message: 'Please keep your message under 500 characters.', field: 'message' });
    }

    const visit = await Visit.findOne({ _id: req.params.id, userId: req.user.id });
    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }
    if (['cancelled', 'completed'].includes(visit.status)) {
      return res.status(400).json({ message: `This menu is ${visit.status} and can no longer be changed.` });
    }
    if (withinNotice(visit)) {
      const link = whatsappLink((await getAppSettings()).whatsappNumber);
      return res.status(409).json({ message: POLICY_TEXT, code: 'WITHIN_NOTICE', whatsappLink: link });
    }
    if ((visit.changeRequests || []).filter((r) => r.kind !== 'date' && r.status === 'open').length >= 3) {
      return res.status(429).json({ message: 'Chef Missy already has your earlier requests. She will be in touch soon.' });
    }

    visit.changeRequests.push({ message });
    await visit.save();

    const client = await User.findById(req.user.id).select('name email');
    await Promise.all([
      createNotification(notiTemplates.adminChangeRequest({ client, visit, message })).catch((err) =>
        console.error('[NOTIFICATION ERROR] Failed to create change request notification:', err.message)
      ),
      sendAdminChangeRequest({ client, visit, message }).catch((err) =>
        console.error('[EMAIL ERROR] Failed to send change request email:', err.message)
      ),
    ]);

    return res.status(201).json({
      message: 'Your request has been sent to Chef Missy.',
      visit: toClientVisit(visit),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * "Request a new date": the reservation keeps its date until Chef Missy accepts.
 * One open request per booking; asking again replaces it.
 */
exports.requestNewDate = async (req, res, next) => {
  try {
    const { date, slot } = req.body || {};
    const note = String(req.body?.note || '').trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    const preferredDate = match ? new Date(`${date}T00:00:00.000Z`) : null;
    if (!preferredDate || isNaN(preferredDate.getTime()) || preferredDate.toISOString().slice(0, 10) !== date) {
      return res.status(400).json({ message: 'Please choose a valid date.', field: 'date' });
    }
    if (!['Morning', 'Afternoon'].includes(slot)) {
      return res.status(400).json({ message: 'Please choose Morning or Afternoon.', field: 'slot' });
    }
    if (note.length > 500) {
      return res.status(400).json({ message: 'Please keep your note under 500 characters.', field: 'note' });
    }

    const visit = await Visit.findOne({ _id: req.params.id, userId: req.user.id });
    if (!visit) return res.status(404).json({ message: 'Booking not found.' });
    if (!['pending', 'confirmed'].includes(visit.status)) {
      return res.status(400).json({ message: `This menu is ${visit.status} and its date can no longer be changed.` });
    }
    if (withinNotice(visit)) {
      const link = whatsappLink((await getAppSettings()).whatsappNumber);
      return res.status(409).json({ message: POLICY_TEXT, code: 'WITHIN_NOTICE', whatsappLink: link });
    }
    if (!isSlotBookable(preferredDate, slot)) {
      return res.status(400).json({ message: 'Please select a date and time slot at least 48 hours in advance.', field: 'date' });
    }
    if (new Date(visit.visitDate).toISOString().slice(0, 10) === date && slotFromWindow(visit.arrivalWindow) === slot) {
      return res.status(400).json({ message: 'That is your current date and time. Please choose another.', field: 'date' });
    }

    visit.changeRequests = visit.changeRequests.filter((r) => !(r.kind === 'date' && r.status === 'open'));
    visit.changeRequests.push({ kind: 'date', message: note, preferredDate, preferredSlot: slot });
    await visit.save();
    const request = visit.changeRequests[visit.changeRequests.length - 1];

    const client = await User.findById(req.user.id).select('name email');
    await Promise.all([
      createNotification(notiTemplates.adminDateRequest({ client, visit, request })).catch((err) =>
        console.error('[NOTIFICATION ERROR] Failed to create date request notification:', err.message)
      ),
      sendAdminDateRequest({ client, visit, request }).catch((err) =>
        console.error('[EMAIL ERROR] Failed to send date request email:', err.message)
      ),
    ]);
    return res.status(201).json({ message: 'Your request has been sent to Chef Missy.', visit: toClientVisit(visit) });
  } catch (err) {
    next(err);
  }
};
