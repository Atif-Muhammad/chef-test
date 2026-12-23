const { servingsSummary } = require('../servings');

module.exports = ({ client, visit, dishes }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const previewTime = (visit.arrivalWindow || 'Time slot pending').trim();
  const dishCount = dishes ? dishes.length : (visit.dishes ? visit.dishes.length : 0);
  const clientName = client?.name || 'Private Client';
  const portions = servingsSummary(visit);

  return {
    recipientRole: 'admin',
    type: 'new_order',
    title: 'New Menu Submitted',
    previewDate: visitDateFormatted,
    previewTime,
    message: `${clientName} has submitted a menu for ${visitDateFormatted}: ${dishCount} dishes, ${portions} servings. Please review it.`,
    link: `/admin/selections?visitId=${visit._id}`,
    data: {
      visitId: visit._id,
      clientId: client?._id,
      metadata: { portions, dishCount },
    },
  };
};
