const day = (d) => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

module.exports = ({ client, visit, request }) => ({
  recipient: client?._id || visit.userId,
  recipientRole: 'client',
  type: 'date_declined',
  title: 'New Date Not Available',
  previewDate: day(visit.visitDate),
  previewTime: (visit.arrivalWindow || '').trim(),
  message: `Chef Missy can’t do ${day(request.preferredDate)}. Your reservation stays on ${day(visit.visitDate)}.${request.reply ? ` "${request.reply}"` : ''}`,
  link: (visit.dishes || []).length ? `/visits/${visit._id}` : `/cart?visitId=${visit._id}`,
  data: { visitId: visit._id, clientId: client?._id || visit.userId },
});
