// Chef Missy moved the client's reservation to another date or time
module.exports = ({ client, visit }) => {
  const date = new Date(visit.visitDate).toLocaleDateString('en-GB', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const slot = (visit.arrivalWindow || '').trim();
  const hasMenu = (visit.dishes || []).length > 0;
  return {
    recipient: client?._id || visit.userId,
    recipientRole: 'client',
    type: 'menu_updated',
    title: 'Date or Time Changed',
    previewDate: date,
    previewTime: slot,
    message: `Chef Missy moved your reservation to ${date}${slot ? ` (${slot})` : ''}.${hasMenu ? '' : ' Tap to choose your dishes.'}`,
    link: hasMenu ? `/visits/${visit._id}` : `/cart?visitId=${visit._id}`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
