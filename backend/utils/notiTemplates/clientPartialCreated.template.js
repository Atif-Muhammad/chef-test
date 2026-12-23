module.exports = ({ client, visit }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const previewTime = (visit.arrivalWindow || 'Time slot pending').trim();
  const dateInputValue = new Date(visit.visitDate).toISOString().split('T')[0];

  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'partial_created',
    title: 'Choose Your Dishes',
    previewDate: visitDateFormatted,
    previewTime,
    message: `Chef Missy has reserved ${visitDateFormatted} for you. Choose your dishes to complete your menu.`,
    link: `/cart?date=${dateInputValue}&visitId=${visit._id}`,
    data: {
      visitId: visit._id,
      clientId: client?._id || visit.userId,
    },
  };
};
