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
    type: 'order_completed',
    title: 'Menu Completed',
    previewDate: visitDateFormatted,
    previewTime: '',
    message: `Your menu for ${visitDateFormatted} is complete. Thank you for choosing Chef Missy!`,
    link: `/history?visitId=${visit._id}`,
    data: {
      visitId: visit._id,
      clientId: client?._id || visit.userId,
    },
  };
};
