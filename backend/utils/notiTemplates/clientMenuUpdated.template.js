// "Menu Updated": Chef Missy changed something on a menu the client already submitted
// (`what`: e.g. 'your shopping list', 'the date or time', 'your menu').
module.exports = ({ client, visit, what = 'your menu' }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'menu_updated',
    title: 'Menu Updated',
    previewDate: visitDateFormatted,
    previewTime: (visit.arrivalWindow || '').trim(),
    message: `Chef Missy updated ${what} for ${visitDateFormatted}. Tap to view your menu.`,
    link: `/visits/${visit._id}`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
