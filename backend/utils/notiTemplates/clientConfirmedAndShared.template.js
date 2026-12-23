// One alert instead of separate "Menu Confirmed" and "Shopping List Ready" ones
module.exports = ({ client, visit }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'confirmed_and_shared',
    title: 'Menu Confirmed',
    previewDate: visitDateFormatted,
    previewTime: (visit.arrivalWindow || '').trim(),
    message: 'Your menu has been confirmed. Your shopping list is ready!',
    link: `/visits/${visit._id}#shopping-list`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
