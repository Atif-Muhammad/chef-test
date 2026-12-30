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
    type: 'shopping_list_shared',
    title: 'Shopping List Ready',
    previewDate: visitDateFormatted,
    previewTime: '',
    message: `Your shopping list for ${visitDateFormatted} is ready.`,
    link: `/visits/${visit._id}#shopping-list`,
    data: {
      visitId: visit._id,
      clientId: client?._id || visit.userId,
    },
  };
};
