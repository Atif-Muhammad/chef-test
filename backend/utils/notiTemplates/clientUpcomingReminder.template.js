// "Upcoming Visit Reminder" (in-app twin of the reminder email sent within 48 hours of the menu date)
module.exports = ({ client, visit }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const slot = (visit.arrivalWindow || '').trim();
  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'upcoming_reminder',
    title: 'Upcoming Menu Reminder',
    previewDate: visitDateFormatted,
    previewTime: slot,
    message: `Reminder: Chef Missy is preparing your menu on ${visitDateFormatted}${slot ? ` (${slot})` : ''}.${
      visit.shoppingListShared && !visit.shoppingRequested ? ' Please have the ingredients on your shopping list ready.' : ''
    }`,
    link: `/visits/${visit._id}`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
