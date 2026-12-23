module.exports = ({ client, visit, message }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const clientName = client?.name || 'A client';
  const preview = String(message || '').length > 120 ? `${String(message).slice(0, 117)}...` : message;

  return {
    recipientRole: 'admin',
    type: 'change_request',
    title: 'Menu Change Requested',
    previewDate: visitDateFormatted,
    previewTime: (visit.arrivalWindow || '').trim(),
    message: `${clientName} asked to change their menu for ${visitDateFormatted}: "${preview}"`,
    link: `/admin/selections?visitId=${visit._id}`,
    data: { visitId: visit._id, clientId: client?._id || visit.userId },
  };
};
