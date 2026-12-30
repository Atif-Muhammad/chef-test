const { menuSummary } = require('../servings');

module.exports = ({ client, visit }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const previewTime = (visit.arrivalWindow || 'Time slot pending').trim();
  const clientName = client?.name || 'Private Client';

  return {
    recipientRole: 'admin',
    type: 'new_order',
    title: 'New Menu Submitted',
    previewDate: visitDateFormatted,
    previewTime,
    message: `${clientName} has submitted a menu for ${visitDateFormatted}: ${menuSummary(visit)}. Please review it.`,
    link: `/admin/selections?visitId=${visit._id}`,
    data: {
      visitId: visit._id,
      clientId: client?._id,
    },
  };
};
