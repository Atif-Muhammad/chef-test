module.exports = ({ client, visit }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const previewTime = (visit.arrivalWindow || 'As scheduled').trim();

  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'order_ready',
    title: 'Meals Prepared',
    previewDate: visitDateFormatted,
    previewTime,
    message: `Your meals for ${visitDateFormatted} have been prepared. Tap to view your menu.`,
    link: `/history?visitId=${visit._id}`,
    data: {
      visitId: visit._id,
      clientId: client?._id || visit.userId,
    },
  };
};
