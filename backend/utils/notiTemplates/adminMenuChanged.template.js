module.exports = ({ client, visit, changes = [] }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const summary = changes.length ? ` ${changes.slice(0, 2).join('; ')}${changes.length > 2 ? '…' : ''}` : '';
  return {
    recipientRole: 'admin',
    type: 'menu_changed',
    title: 'Menu Changed',
    previewDate: visitDateFormatted,
    previewTime: (visit.arrivalWindow || '').trim(),
    message: `${client?.name || 'A client'} changed their menu for ${visitDateFormatted}.${summary}`,
    link: `/admin/selections?visitId=${visit._id}`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
