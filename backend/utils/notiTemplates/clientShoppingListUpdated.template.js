// Chef Missy changed a shopping list the client can already see (menu changes alone send no alert)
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
    type: 'shopping_list_updated',
    title: 'Shopping List Updated',
    previewDate: visitDateFormatted,
    previewTime: (visit.arrivalWindow || '').trim(),
    message: `Chef Missy updated your shopping list for ${visitDateFormatted}. Please check it before you shop.`,
    link: `/visits/${visit._id}#shopping-list`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
