module.exports = ({ client, visit }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const previewTime = (visit.arrivalWindow || 'Time slot pending').trim();

  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'order_submitted',
    title: 'Menu Submitted',
    previewDate: visitDateFormatted,
    previewTime,
    message: `Your menu for ${visitDateFormatted} has been sent to Chef Missy for review.`,
    link: `/history?visitId=${visit._id}`,
    data: {
      visitId: visit._id,
      clientId: client?._id || visit.userId,
    },
  };
};
