const adminNewOrder = require('./adminNewOrder.template');
const clientOrderSubmitted = require('./clientOrderSubmitted.template');
const clientPartialCreated = require('./clientPartialCreated.template');
const clientOrderConfirmed = require('./clientOrderConfirmed.template');
const clientOrderReady = require('./clientOrderReady.template');
const clientOrderCompleted = require('./clientOrderCompleted.template');
const clientOrderCancelled = require('./clientOrderCancelled.template');
const clientShoppingListShared = require('./clientShoppingListShared.template');
const clientConfirmedAndShared = require('./clientConfirmedAndShared.template');
const adminChangeRequest = require('./adminChangeRequest.template');
const adminMenuChanged = require('./adminMenuChanged.template');
const adminDietaryUpdate = require('./adminDietaryUpdate.template');
const clientShoppingListUpdated = require('./clientShoppingListUpdated.template');
const clientRescheduled = require('./clientRescheduled.template');
const clientUpcomingReminder = require('./clientUpcomingReminder.template');

module.exports = {
  adminNewOrder,
  clientOrderSubmitted,
  clientPartialCreated,
  clientOrderConfirmed,
  clientOrderReady,
  clientOrderCompleted,
  clientOrderCancelled,
  clientShoppingListShared,
  clientConfirmedAndShared,
  adminChangeRequest,
  adminMenuChanged,
  adminDietaryUpdate,
  clientShoppingListUpdated,
  clientRescheduled,
  clientUpcomingReminder,
};
