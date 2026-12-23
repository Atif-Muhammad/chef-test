const Visit = require('../../models/user-models/Visit');
const User = require('../../models/user-models/User');
const Dish = require('../../models/shared/Dish');
const { checkAllergyConflicts } = require('../../services/shared/allergyFlag.service');
const {
  sendVisitStatusUpdateEmail,
  sendShoppingListSharedEmail,
  sendConfirmedAndSharedEmail,
  sendIncompleteAppointmentInvitation,
} = require('../../services/shared/email.service');
const {
  generateShoppingListForVisit,
  rebuildShoppingList,
  clampServings,
} = require('../../services/shared/shoppingList.service');
const { createNotification, templates: notiTemplates } = require('../../services/shared/notification.service');

exports.getAllVisits = async (req, res, next) => {
  try {
    const { tab, view, sort, startDate, endDate, search, status } = req.query;
    const query = {};

    // Date filtering based on tab & from-to params
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

    if (view) {
      // Client Selections: upcoming | past | all | custom (from/to). Menu dates are stored as UTC midnight of the
      // calendar day, and "today" is today in Dubai.
      const day = (str) => new Date(`${String(str).slice(0, 10)}T00:00:00.000Z`);
      const today = day(new Date(now.getTime() + 4 * 3600 * 1000).toISOString());
      const range = {};
      if (view === 'upcoming') range.$gte = today;
      if (view === 'past') range.$lt = today;
      if (view === 'custom') {
        if (startDate && !isNaN(day(startDate))) range.$gte = day(startDate);
        if (endDate && !isNaN(day(endDate))) range.$lt = new Date(day(endDate).getTime() + 24 * 3600 * 1000);
      }
      if (Object.keys(range).length) query.visitDate = range;
      // Upcoming means still going ahead, unless a status was picked
      if (view === 'upcoming' && (!status || status === 'all')) query.status = { $nin: ['cancelled', 'completed'] };
    } else if (tab === 'upcoming') {
      const dateFilter = {};
      if (startDate) {
        const s = new Date(startDate);
        dateFilter.$gte = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
      } else {
        dateFilter.$gte = todayStart;
      }
      if (endDate) {
        const e = new Date(endDate);
        dateFilter.$lte = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
      }
      query.visitDate = dateFilter;
    } else if (tab === 'past') {
      const dateFilter = {};
      const yesterdayEnd = new Date(todayStart.getTime() - 1);

      let endBound = yesterdayEnd;
      if (endDate) {
        const e = new Date(endDate);
        endBound = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
      }
      dateFilter.$lte = endBound;

      if (startDate) {
        const s = new Date(startDate);
        dateFilter.$gte = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
      } else {
        // Default to last 30 days
        const thirtyDaysAgo = new Date(endBound.getTime() - 30 * 24 * 60 * 60 * 1000);
        dateFilter.$gte = new Date(thirtyDaysAgo.getFullYear(), thirtyDaysAgo.getMonth(), thirtyDaysAgo.getDate(), 0, 0, 0, 0);
      }
      query.visitDate = dateFilter;
    } else if (startDate || endDate) {
      // All visits with explicit date filter
      const dateFilter = {};
      if (startDate) {
        const s = new Date(startDate);
        dateFilter.$gte = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
      }
      if (endDate) {
        const e = new Date(endDate);
        dateFilter.$lte = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
      }
      query.visitDate = dateFilter;
    }

    // Status filter
    if (status && status !== 'all') {
      query.status = status;
    }

    // Search query across client details, dish names, and reservation notes
    if (search && search.trim()) {
      const q = search.trim().replace(/^#/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // escape: user text is a literal, not a pattern (ReDoS)
      const regex = new RegExp(q, 'i');

      const [matchingUsers, matchingDishes] = await Promise.all([
        User.find({
          $or: [
            { name: regex },
            { email: regex },
            { location: regex },
          ],
        }).select('_id'),
        Dish.find({ name: regex }).select('_id'),
      ]);

      const userIds = matchingUsers.map((u) => u._id);
      const dishIds = matchingDishes.map((d) => d._id);

      const orConditions = [
        { notes: regex },
        { chefNotes: regex },
        { specialRequests: regex },
        { arrivalWindow: regex },
        { bookingNumber: regex },
        { 'dishes.dishName': regex },
      ];
      if (userIds.length > 0) orConditions.push({ userId: { $in: userIds } });
      if (dishIds.length > 0) orConditions.push({ 'dishes.dishId': { $in: dishIds } });

      query.$or = orConditions;
    }

    let sortOrder = { visitDate: -1 };
    if (tab === 'upcoming' || (startDate && (!endDate || new Date(endDate) >= now))) {
      sortOrder = { visitDate: 1 };
    }

    if (sort === 'newest') sortOrder = { createdAt: -1 };
    if (sort === 'date') sortOrder = { visitDate: view === 'past' ? -1 : 1, createdAt: -1 };

    const visits = await Visit.find(query)
      .populate('userId', 'name email phone location dietaryPreferences allergies dislikedIngredients specialRequests adultsCount childrenCount childrenAges')
      .populate('dishes.dishId', 'name photoUrl allergens isTimeIntensive type')
      .sort(sortOrder);

    // Attach computed allergy flags for each visit
    const visitsWithAllergyFlags = visits.map((visit) => {
      const visitObj = visit.toObject();
      const userAllergies = visit.userId ? visit.userId.allergies : [];
      const dishes = (visit.dishes || []).map((d) => d.dishId).filter(Boolean);
      visitObj.allergyFlags = checkAllergyConflicts(dishes, userAllergies);
      return visitObj;
    });

    return res.json({ visits: visitsWithAllergyFlags });
  } catch (err) {
    next(err);
  }
};

exports.scheduleVisitForClient = async (req, res, next) => {
  try {
    const {
      clientId,
      visitDate,
      adults = 2,
      children = 0,
      childrenAges = '',
      arrivalWindow = '',
      chefNotes = '',
      notes = '',
      specialRequests = '',
      servings,
      dishes = [],
    } = req.body;

    if (!clientId || !visitDate) {
      return res.status(400).json({ message: 'Client and date are required.' });
    }

    const client = await User.findById(clientId);
    if (!client) {
      return res.status(404).json({ message: 'Client not found.' });
    }

    const adultsNum = Math.max(1, parseInt(adults, 10) || 2);
    const childrenNum = Math.max(0, parseInt(children, 10) || 0);
    // Starting servings for every dish (2-6); each dish can carry its own
    const guests = clampServings(servings);

    // Process dishes if provided by admin
    let visitDishes = [];
    let shoppingListSnapshot = [];
    if (Array.isArray(dishes) && dishes.length > 0) {
      if (dishes.length > 7) {
        return res.status(400).json({ message: 'Maximum 7 dishes allowed per menu.' });
      }

      const dishIds = dishes.map((d) => (typeof d === 'object' ? d.dishId || d._id : d));
      const dbDishes = await Dish.find({ _id: { $in: dishIds } });
      const dishMap = new Map(dbDishes.map((d) => [d._id.toString(), d]));

      // Check time-intensive dishes
      let timeIntensiveCount = 0;
      for (const id of dishIds) {
        const d = dishMap.get(id.toString());
        if (d && d.isTimeIntensive) timeIntensiveCount++;
      }
      if (timeIntensiveCount > 2) {
        return res.status(400).json({ message: 'Maximum 2 time-intensive dishes allowed per menu.' });
      }

      visitDishes = dishIds.map((id, i) => {
        const d = dishMap.get(id.toString());
        const raw = dishes[i];
        return {
          dishId: id,
          course: d?.type || 'main',
          servings: clampServings(raw && typeof raw === 'object' ? raw.servings : undefined, guests),
        };
      });

      shoppingListSnapshot = await generateShoppingListForVisit(visitDishes);
    }

    const visit = await Visit.create({
      userId: client._id,
      visitDate: new Date(visitDate),
      adults: adultsNum,
      children: childrenNum,
      childrenAges: (childrenAges || '').trim(),
      guests,
      arrivalWindow: (arrivalWindow || '').trim(),
      chefNotes: (chefNotes || '').trim(),
      notes: (notes || '').trim(),
      specialRequests: (specialRequests || notes || '').trim(),
      preparedBy: 'Chef Missy',
      scheduledByAdmin: true,
      status: 'pending',
      dishes: visitDishes,
      shoppingList: shoppingListSnapshot,
    });

    // Check if any core details are missing
    const hasDishes = visitDishes.length > 0;
    const missingDetails = [];
    if (!hasDishes) {
      missingDetails.push('Menu & dish selections (choose up to 7 courses)');
    }
    if (childrenNum > 0 && !childrenAges.trim()) {
      missingDetails.push('Children ages');
    }
    if (!notes.trim() && !specialRequests.trim()) {
      missingDetails.push('Dietary notes & preparation requests (optional)');
    }

    let emailSent = false;
    // Condition 2:
    // i. If ALL details are already put/filled by admin (has dishes selected), then NO email is sent upon creation.
    // ii. If details are missing (e.g. no dishes selected yet), send an invitation email asking user to fill in with deep link.
    if (!hasDishes) {
      if (client.email) {
        emailSent = await sendIncompleteAppointmentInvitation(client, visit, missingDetails)
          .then(() => true)
          .catch((err) => {
            console.error('[EMAIL ERROR] Failed to send appointment invitation email:', err.message);
            return false;
          });
      }
      await createNotification(notiTemplates.clientPartialCreated({ client, visit })).catch((err) =>
        console.error('[NOTIFICATION ERROR] Failed to create partial appointment notification:', err.message)
      );
    }

    const populated = await Visit.findById(visit._id)
      .populate('userId', 'name email phone location dietaryPreferences allergies dislikedIngredients specialRequests')
      .populate('dishes.dishId', 'name photoUrl allergens isTimeIntensive type');

    return res.status(201).json({
      message: hasDishes
        ? 'Appointment created with full menu selection. Confirmation email will be sent when you confirm the appointment.'
        : 'Appointment scheduled. Invitation email sent to client with direct link to choose their menu.',
      visit: populated,
      emailSent,
    });
  } catch (err) {
    next(err);
  }
};

const EDITABLE_STATUSES = ['pending', 'confirmed'];

/** Closes a client's open date request as accepted once the booking has moved. */
function settleDateRequests(visit) {
  (visit.changeRequests || []).forEach((r) => {
    if (r.kind === 'date' && r.status === 'open') Object.assign(r, { status: 'resolved', outcome: 'accepted', resolvedAt: new Date() });
  });
}

/** One alert and one email about the new date (`visit.userId` populated). */
const tellClientRescheduled = (visit) =>
  Promise.all([
    createNotification(notiTemplates.clientRescheduled({ client: visit.userId, visit })).catch((err) =>
      console.error('[NOTIFICATION ERROR] Failed to send reschedule notification:', err.message)
    ),
    visit.userId.email
      ? sendVisitStatusUpdateEmail(visit.userId, visit, 'rescheduled').catch((err) =>
          console.error('[EMAIL ERROR] Failed to send reschedule email:', err.message)
        )
      : null,
  ]);
const cleanText = (v, max) => String(v ?? '').trim().slice(0, max);

/** Everything the Edit menu screen needs: the booking's dishes with their master recipe (admin only). */
exports.getVisitMenu = async (req, res, next) => {
  try {
    const visit = await Visit.findById(req.params.id).populate('userId', 'name allergies dietaryPreferences dislikedIngredients');
    if (!visit) return res.status(404).json({ message: 'Booking not found.' });
    const recipes = await Dish.find({ _id: { $in: visit.dishes.map((d) => d.dishId) } }).lean();
    const byId = new Map(recipes.map((d) => [String(d._id), d]));
    return res.json({
      visitId: visit._id,
      bookingNumber: visit.bookingNumber,
      visitDate: visit.visitDate,
      arrivalWindow: visit.arrivalWindow,
      status: visit.status,
      editable: EDITABLE_STATUSES.includes(visit.status),
      guests: visit.guests,
      specialRequests: visit.specialRequests || visit.notes,
      shoppingListShared: visit.shoppingListShared,
      client: visit.userId,
      dishes: visit.dishes.map((d) => {
        const dish = byId.get(String(d.dishId));
        return {
          dishId: d.dishId,
          name: d.dishName || dish?.name || 'Dish no longer available',
          course: d.course,
          servings: d.servings,
          customNotes: d.customNotes || '',
          adjustedIngredients: (d.adjustedIngredients || []).map(({ name, qty, unit, substitution, exclusion }) => ({ name, qty, unit, substitution, exclusion })),
          allergens: Array.isArray(d.allergens) ? d.allergens : null,
          isDeleted: !dish,
          isCustom: Boolean(dish?.isCustom),
          isTimeIntensive: Boolean(dish?.isTimeIntensive),
          dishAllergens: dish?.allergens || [],
          recipe: (dish?.ingredients || []).map(({ name, qtyPer2, unit }) => ({ name, qty: qtyPer2, unit })),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Saves the Edit menu screen: dishes, servings and ingredient changes for this booking only.
 * Master recipes are never touched. The shopping list is recalculated and keeps the chef's own list edits.
 */
exports.adjustVisitRecipes = async (req, res, next) => {
  try {
    const { dishes } = req.body;
    const visit = await Visit.findById(req.params.id);
    if (!visit) return res.status(404).json({ message: 'Booking not found.' });
    if (!EDITABLE_STATUSES.includes(visit.status)) {
      return res.status(400).json({ message: `A ${visit.status} menu can no longer be edited.` });
    }
    if (!Array.isArray(dishes) || dishes.length === 0) {
      return res.status(400).json({ message: 'A menu needs at least one dish.' });
    }
    if (dishes.length > 7) return res.status(400).json({ message: 'Maximum 7 dishes allowed per menu.' });

    const ids = dishes.map((d) => String(d?.dishId?._id || d?.dishId || ''));
    if (ids.some((id) => !/^[a-f0-9]{24}$/i.test(id)) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ message: 'Each dish can be on the menu only once.' });
    }
    const previous = new Map(visit.dishes.map((d) => [String(d.dishId), d.toObject()]));
    const found = await Dish.find({ _id: { $in: ids } }).select('name type isTimeIntensive').lean();
    const byId = new Map(found.map((d) => [String(d._id), d]));
    // A dish deleted from the catalogue can stay on a menu it was already on, but not be added
    if (ids.some((id) => !byId.has(id) && !previous.has(id))) {
      return res.status(400).json({ message: 'One of the dishes no longer exists.' });
    }
    if (found.filter((d) => d.isTimeIntensive).length > 2) {
      return res.status(400).json({ message: 'Maximum 2 dishes marked Extra Prep Time allowed per menu.' });
    }
    if (dishes.some((d) => !Number.isInteger(Number(d.servings)) || d.servings < 2 || d.servings > 6)) {
      return res.status(400).json({ message: 'Servings must be between 2 and 6 for each dish.' });
    }

    const updatedDishes = dishes.map((d, i) => {
      const before = previous.get(ids[i]);
      const dish = byId.get(ids[i]);
      const adjusted = (Array.isArray(d.adjustedIngredients) ? d.adjustedIngredients : [])
        .slice(0, 100)
        .map((ing) => ({
          name: cleanText(ing?.name, 120),
          qty: Math.max(0, Number(ing?.qty) || 0),
          unit: cleanText(ing?.unit, 80),
          substitution: cleanText(ing?.substitution, 120),
          exclusion: ing?.exclusion === true,
        }))
        .filter((ing) => ing.name);
      return {
        dishId: ids[i],
        dishName: before?.dishName || dish?.name || '',
        course: dish?.type || before?.course || 'main',
        servings: Number(d.servings),
        customNotes: d.customNotes === undefined ? before?.customNotes || '' : cleanText(d.customNotes, 500),
        allergens: Array.isArray(d.allergens) ? [...new Set(d.allergens.map((a) => cleanText(a, 80)).filter(Boolean))] : null,
        adjustedIngredients: adjusted,
      };
    });

    // What the client or the shopping list would notice (a private note alone isn't a menu change)
    const signature = (list) =>
      JSON.stringify(
        list.map((d) => [
          String(d.dishId),
          d.servings,
          d.allergens || null,
          (d.adjustedIngredients || []).map((a) => [a.name, a.qty, a.unit, a.substitution, a.exclusion]),
        ])
      );
    const before = [...previous.values()];
    const changed = signature(before) !== signature(updatedDishes);
    if (changed) visit.shoppingList = await rebuildShoppingList(before, updatedDishes, visit.shoppingList);
    visit.dishes = updatedDishes;
    await visit.save();

    if (changed) {
      await createNotification(notiTemplates.clientMenuUpdated({ client: { _id: visit.userId }, visit, what: 'your menu' })).catch((err) =>
        console.error('[NOTIFICATION ERROR] Failed to send menu updated notification:', err.message)
      );
    }

    const toCheck = visit.shoppingList.filter((i) => i.needsCheck).map((i) => i.name);
    return res.json({
      message: changed ? 'Menu saved. The shopping list was recalculated and the client was notified.' : 'Saved.',
      changed,
      toCheck,
      visit: await populateAdminVisit(visit._id),
    });
  } catch (err) {
    next(err);
  }
};

exports.shareShoppingListWithClient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const visit = await Visit.findById(id).populate('userId', 'name email phone location');
    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    visit.shoppingListShared = true;
    await visit.save();

    if (visit.userId && visit.userId.email) {
      await sendShoppingListSharedEmail(visit.userId, visit, visit.shoppingList).catch((err) =>
        console.error('[EMAIL ERROR] Failed to send shopping list email:', err.message)
      );
    }

    if (visit.userId) {
      await createNotification(notiTemplates.clientShoppingListShared({ client: visit.userId, visit })).catch((err) =>
        console.error('[NOTIFICATION ERROR] Failed to create shopping list notification:', err.message)
      );
    }

    return res.json({
      message: 'Shopping list shared with the client.',
      visit,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateVisitStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, arrivalWindow, chefNotes, cancellationReason, visitDate } = req.body;

    const validStatuses = ['pending', 'confirmed', 'ready', 'completed', 'cancelled'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const visit = await Visit.findById(id).populate('userId', 'name email phone location');
    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    // Only the chef cancels (clients ask her on WhatsApp), at any point before the booking is completed
    if (status === 'cancelled' && ['completed', 'cancelled'].includes(visit.status)) {
      return res.status(400).json({ message: `This booking is already ${visit.status}.` });
    }

    // Changing only the date or time (no status): active bookings, and never into the past
    if (!status && (visitDate || arrivalWindow !== undefined)) {
      if (!EDITABLE_STATUSES.includes(visit.status)) {
        return res.status(400).json({ message: `The date of a ${visit.status} booking can no longer be changed.` });
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (visitDate && !(new Date(visitDate) >= today)) {
        return res.status(400).json({ message: 'Please choose a valid date that is not in the past.' });
      }
    }

    const dateBefore = visit.visitDate ? new Date(visit.visitDate).toDateString() : '';
    const windowBefore = visit.arrivalWindow || '';
    const statusBefore = visit.status;
    if (status) visit.status = status;
    if (visitDate) visit.visitDate = new Date(visitDate);
    if (arrivalWindow !== undefined) visit.arrivalWindow = arrivalWindow.trim();
    // Date or time changed with no status alert to carry it
    const timingChanged =
      (visit.visitDate ? new Date(visit.visitDate).toDateString() : '') !== dateBefore || (visit.arrivalWindow || '') !== windowBefore;
    const notifyTimingChange =
      timingChanged && (!status || status === statusBefore) && !['cancelled', 'completed'].includes(visit.status);
    if (timingChanged) {
      visit.reminderSent = false; // remind them of the new date
      settleDateRequests(visit); // she already moved it
    }
    if (chefNotes !== undefined) visit.chefNotes = chefNotes.trim();
    if (cancellationReason !== undefined) visit.cancellationReason = cancellationReason.trim();

    if (status === 'cancelled') {
      visit.cancelledBy = 'admin';
    }

    await visit.save();

    // Send automated email notification via Nodemailer asynchronously (for confirmation, ready & cancellation)
    if (visit.userId && visit.userId.email && (status === 'confirmed' || status === 'ready' || status === 'cancelled')) {
      await sendVisitStatusUpdateEmail(visit.userId, visit, status).catch((err) =>
        console.error('[EMAIL ERROR] Failed to send booking status email:', err.message)
      );
    }

    // Send automated in-system notifications for status transitions
    if (visit.userId) {
      if (status === 'confirmed') {
        await createNotification(notiTemplates.clientOrderConfirmed({ client: visit.userId, visit })).catch((err) =>
          console.error('[NOTIFICATION ERROR] Failed to send confirmed notification:', err.message)
        );
      } else if (status === 'ready') {
        await createNotification(notiTemplates.clientOrderReady({ client: visit.userId, visit })).catch((err) =>
          console.error('[NOTIFICATION ERROR] Failed to send ready notification:', err.message)
        );
      } else if (status === 'completed') {
        await createNotification(notiTemplates.clientOrderCompleted({ client: visit.userId, visit })).catch((err) =>
          console.error('[NOTIFICATION ERROR] Failed to send completed notification:', err.message)
        );
      } else if (status === 'cancelled') {
        await createNotification(notiTemplates.clientOrderCancelled({ client: visit.userId, visit })).catch((err) =>
          console.error('[NOTIFICATION ERROR] Failed to send cancelled notification:', err.message)
        );
      }
    }

    if (notifyTimingChange && visit.userId) {
      await tellClientRescheduled(visit);
    }

    // Re-populate with dishes to return updated representation
    const updated = await Visit.findById(id)
      .populate('userId', 'name email phone location dietaryPreferences allergies dislikedIngredients specialRequests adultsCount childrenCount childrenAges')
      .populate('dishes.dishId', 'name photoUrl allergens isTimeIntensive type');

    const visitObj = updated.toObject();
    const userAllergies = visitObj.userId ? visitObj.userId.allergies : [];
    const dishes = (visitObj.dishes || []).map((d) => d.dishId).filter(Boolean);
    visitObj.allergyFlags = checkAllergyConflicts(dishes, userAllergies);

    return res.json({
      message: status ? `Booking marked as ${visit.status}. Client notified.` : 'Booking updated.',
      visit: visitObj,
    });
  } catch (err) {
    next(err);
  }
};

exports.getClientAllergyProfiles = async (req, res, next) => {
  try {
    const clients = await User.find()
      .select('name email location photoUrl dietaryPreferences allergies dislikedIngredients adultsCount childrenCount childrenAges specialRequests status favouriteDishes createdAt +chefPrivateNotes')
      .populate({
        path: 'favouriteDishes',
        select: 'name photoUrl allergens isTimeIntensive type spiceLevel categoryId tags',
        populate: { path: 'categoryId', select: 'name slug' },
      })
      .sort({ name: 1 });

    const clientStats = await Promise.all(
      clients.map(async (client) => {
        const clientObj = client.toObject();
        const visitCount = await Visit.countDocuments({ userId: client._id });
        const lastVisit = await Visit.findOne({ userId: client._id }).sort({ visitDate: -1 }).select('visitDate status');
        clientObj.visitCount = visitCount;
        clientObj.lastVisitDate = lastVisit ? lastVisit.visitDate : null;
        clientObj.favouriteDishes = clientObj.favouriteDishes || [];
        clientObj.favouriteCount = clientObj.favouriteDishes.length;
        return clientObj;
      })
    );

    return res.json({ clients: clientStats });
  } catch (err) {
    next(err);
  }
};

exports.getClientProfile = async (req, res, next) => {
  try {
    const { id } = req.params;
    const client = await User.findById(id)
      .select(
        'name email phone location photoUrl dob gender dietaryPreferences allergies dislikedIngredients specialRequests status createdAt'
      )
      .lean();

    if (!client) {
      return res.status(404).json({ message: 'Client not found.' });
    }

    const [totalVisitsCount, latestVisit] = await Promise.all([
      Visit.countDocuments({ userId: id }),
      Visit.findOne({ userId: id }).sort({ visitDate: -1 }).select('visitDate arrivalWindow').lean(),
    ]);

    return res.json({
      client,
      totalVisits: totalVisitsCount,
      latestVisit: latestVisit || null,
    });
  } catch (err) {
    next(err);
  }
};

exports.getClientFavourites = async (req, res, next) => {
  try {
    const { id } = req.params;
    const client = await User.findById(id)
      .select('favouriteDishes')
      .populate({
        path: 'favouriteDishes',
        select: 'name photoUrl allergens isTimeIntensive type spiceLevel categoryId description tags',
        populate: { path: 'categoryId', select: 'name slug' },
      })
      .lean();

    if (!client) {
      return res.status(404).json({ message: 'Client not found.' });
    }

    return res.json({
      favourites: client.favouriteDishes || [],
    });
  } catch (err) {
    next(err);
  }
};

exports.getClientVisits = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const client = await User.findById(id).select('allergies').lean();
    if (!client) {
      return res.status(404).json({ message: 'Client not found.' });
    }

    const visitFilter = { userId: id };
    if (startDate || endDate) {
      const dateFilter = {};
      if (startDate) {
        const s = new Date(startDate);
        dateFilter.$gte = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
      }
      if (endDate) {
        const e = new Date(endDate);
        dateFilter.$lte = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
      }
      visitFilter.visitDate = dateFilter;
    }

    const [visits, totalVisitsCount] = await Promise.all([
      Visit.find(visitFilter)
        .populate('dishes.dishId', 'name photoUrl allergens isTimeIntensive type')
        .sort({ visitDate: -1 })
        .then((list) => list.map((v) => v.toObject())),
      Visit.countDocuments({ userId: id }),
    ]);

    const enrichedVisits = visits.map((v) => {
      const dishes = (v.dishes || []).map((d) => d.dishId).filter(Boolean);
      return {
        ...v,
        allergyFlags: checkAllergyConflicts(dishes, client.allergies || []),
      };
    });

    return res.json({
      visits: enrichedVisits,
      totalVisits: totalVisitsCount,
    });
  } catch (err) {
    next(err);
  }
};

// Private Chef Notes: one admin-only note per family
exports.updateClientPrivateNotes = async (req, res, next) => {
  try {
    const notes = typeof req.body?.chefPrivateNotes === 'string' ? req.body.chefPrivateNotes.slice(0, 5000) : '';
    const client = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { chefPrivateNotes: notes.trim() } },
      { new: true, runValidators: true }
    ).select('+chefPrivateNotes');
    if (!client) return res.status(404).json({ message: 'Client not found.' });
    return res.json({ message: 'Private notes saved.', chefPrivateNotes: client.chefPrivateNotes });
  } catch (err) {
    next(err);
  }
};

exports.getClientDetail = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;
    const client = await User.findById(id)
      .select(
        'name email location photoUrl dietaryPreferences allergies dislikedIngredients adultsCount childrenCount childrenAges specialRequests status favouriteDishes createdAt +chefPrivateNotes'
      )
      .populate({
        path: 'favouriteDishes',
        select: 'name photoUrl allergens isTimeIntensive type spiceLevel categoryId description tags',
        populate: { path: 'categoryId', select: 'name slug' },
      });
    if (!client) {
      return res.status(404).json({ message: 'Client not found.' });
    }

    const visitFilter = { userId: id };
    if (startDate || endDate) {
      const dateFilter = {};
      if (startDate) {
        const s = new Date(startDate);
        dateFilter.$gte = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
      }
      if (endDate) {
        const e = new Date(endDate);
        dateFilter.$lte = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
      }
      visitFilter.visitDate = dateFilter;
    }

    const [visits, totalVisitsCount] = await Promise.all([
      Visit.find(visitFilter)
        .populate('dishes.dishId', 'name photoUrl allergens isTimeIntensive type')
        .sort({ visitDate: -1 }),
      Visit.countDocuments({ userId: id }),
    ]);

    const now = new Date();
    const upcomingVisits = [];
    const pastVisits = [];

    visits.forEach((v) => {
      const visitObj = v.toObject();
      const dishes = (visitObj.dishes || []).map((d) => d.dishId).filter(Boolean);
      visitObj.allergyFlags = checkAllergyConflicts(dishes, client.allergies || []);

      if (new Date(v.visitDate) >= now) {
        upcomingVisits.push(visitObj);
      } else {
        pastVisits.push(visitObj);
      }
    });

    return res.json({
      client,
      favourites: client.favouriteDishes || [],
      upcomingVisits,
      pastVisits,
      totalVisits: totalVisitsCount,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateClientStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['active', 'terminated'].includes(status)) {
      return res.status(400).json({ message: "Invalid status. Must be 'active' or 'terminated'." });
    }

    const client = await User.findById(id);
    if (!client) {
      return res.status(404).json({ message: 'Client not found.' });
    }

    client.status = status;
    await client.save();

    return res.json({
      message: `Client status updated to ${status}.`,
      client: {
        _id: client._id,
        name: client.name,
        email: client.email,
        status: client.status,
      },
    });
  } catch (err) {
    next(err);
  }
};

const populateAdminVisit = (id) =>
  Visit.findById(id)
    .populate('userId', 'name email phone location dietaryPreferences allergies dislikedIngredients specialRequests adultsCount childrenCount childrenAges')
    .populate('dishes.dishId', 'name photoUrl allergens isTimeIntensive type');

/**
 * "Confirm & share shopping list": confirms the menu and releases the shopping list in one step,
 * with ONE alert and ONE email to the client instead of two of each.
 */
exports.confirmAndShareVisit = async (req, res, next) => {
  try {
    const visit = await Visit.findById(req.params.id).populate('userId', 'name email phone location');
    if (!visit) {
      return res.status(404).json({ message: 'Booking not found.' });
    }
    if (['cancelled', 'completed'].includes(visit.status)) {
      return res.status(400).json({ message: `A ${visit.status} booking cannot be confirmed.` });
    }
    if (!Array.isArray(visit.dishes) || visit.dishes.length === 0) {
      return res.status(400).json({ message: 'The client has not chosen any dishes yet.' });
    }
    if (!Array.isArray(visit.shoppingList) || visit.shoppingList.length === 0) {
      return res.status(400).json({ message: 'The shopping list is empty. Recalculate or add items before sharing it.' });
    }

    visit.status = 'confirmed';
    visit.shoppingListShared = true;
    await visit.save();

    if (visit.userId) {
      await Promise.all([
        visit.userId.email
          ? sendConfirmedAndSharedEmail(visit.userId, visit, visit.shoppingList).catch((err) =>
              console.error('[EMAIL ERROR] Failed to send confirm & share email:', err.message)
            )
          : null,
        createNotification(notiTemplates.clientConfirmedAndShared({ client: visit.userId, visit })).catch((err) =>
          console.error('[NOTIFICATION ERROR] Failed to create confirm & share notification:', err.message)
        ),
      ]);
    }

    const updated = await populateAdminVisit(visit._id);
    const visitObj = updated.toObject();
    const dishes = (visitObj.dishes || []).map((d) => d.dishId).filter(Boolean);
    visitObj.allergyFlags = checkAllergyConflicts(dishes, visitObj.userId ? visitObj.userId.allergies : []);

    return res.json({
      message: 'Menu confirmed and shopping list shared. The client was notified once.',
      visit: visitObj,
    });
  } catch (err) {
    next(err);
  }
};

/** Marks a client's change request as handled (or reopens it). */
exports.updateChangeRequest = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['open', 'resolved'].includes(status)) {
      return res.status(400).json({ message: 'Status must be open or resolved.' });
    }
    const visit = await Visit.findById(req.params.id);
    if (!visit) return res.status(404).json({ message: 'Booking not found.' });
    const request = visit.changeRequests.id(req.params.requestId);
    if (!request) return res.status(404).json({ message: 'Change request not found.' });
    if (request.kind === 'date') return res.status(400).json({ message: 'Please accept or decline a date request.' });
    request.status = status;
    request.resolvedAt = status === 'resolved' ? new Date() : null;
    await visit.save();
    return res.json({ message: status === 'resolved' ? 'Marked as handled.' : 'Reopened.', changeRequests: visit.changeRequests });
  } catch (err) {
    next(err);
  }
};

/**
 * Accept or decline a client's date request. Accepting moves the booking to the date and time in the body
 * (she can set an exact time), or to what the client asked for.
 */
exports.decideDateRequest = async (req, res, next) => {
  try {
    const { accept, visitDate, arrivalWindow, reply } = req.body || {};
    if (typeof accept !== 'boolean') return res.status(400).json({ message: 'accept must be true or false.' });
    const visit = await Visit.findById(req.params.id).populate('userId', 'name email');
    if (!visit) return res.status(404).json({ message: 'Booking not found.' });
    const request = visit.changeRequests.id(req.params.requestId);
    if (!request || request.kind !== 'date') return res.status(404).json({ message: 'Date request not found.' });
    if (request.status !== 'open') return res.status(409).json({ message: 'This request was already answered.' });
    if (!EDITABLE_STATUSES.includes(visit.status)) {
      return res.status(400).json({ message: `The date of a ${visit.status} booking can no longer be changed.` });
    }

    if (accept) {
      const newDate = visitDate ? new Date(visitDate) : request.preferredDate;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (!(newDate >= today)) return res.status(400).json({ message: 'Please choose a valid date that is not in the past.' });
      visit.visitDate = newDate;
      visit.arrivalWindow = cleanText(arrivalWindow, 60) || request.preferredSlot;
      visit.reminderSent = false;
      settleDateRequests(visit);
    } else {
      Object.assign(request, { status: 'resolved', outcome: 'declined', reply: cleanText(reply, 300), resolvedAt: new Date() });
    }
    await visit.save();

    if (visit.userId) {
      if (accept) {
        await tellClientRescheduled(visit);
      } else {
        await Promise.all([
          createNotification(notiTemplates.clientDateDeclined({ client: visit.userId, visit, request })).catch((err) =>
            console.error('[NOTIFICATION ERROR] Failed to send date declined notification:', err.message)
          ),
          visit.userId.email
            ? sendVisitStatusUpdateEmail(visit.userId, visit, 'dateDeclined', { request }).catch((err) =>
                console.error('[EMAIL ERROR] Failed to send date declined email:', err.message)
              )
            : null,
        ]);
      }
    }
    return res.json({ message: accept ? 'Booking moved. The client was told.' : 'Request declined. The client was told.', visit: await populateAdminVisit(visit._id) });
  } catch (err) {
    next(err);
  }
};
