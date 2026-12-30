const { reminderText, startTime } = require('../reminder');

// In-app twin of the reminder email sent the day before the menu date
module.exports = ({ client, visit }) => {
  const { when, groceries } = reminderText(visit);
  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'upcoming_reminder',
    title: 'Your Menu Is Tomorrow',
    previewDate: new Date(visit.visitDate).toLocaleDateString('en-GB', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }),
    previewTime: startTime(visit.arrivalWindow),
    message: `Chef Missy will prepare your menu ${when}.${groceries ? ` ${groceries}` : ''}`,
    link: `/visits/${visit._id}${visit.shoppingListShared && !visit.shoppingRequested ? '#shopping-list' : ''}`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
