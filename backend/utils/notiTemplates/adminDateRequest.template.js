const day = (d) => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

module.exports = ({ client, visit, request }) => ({
  recipientRole: 'admin',
  type: 'change_request',
  title: 'New Date Requested',
  previewDate: day(request.preferredDate),
  previewTime: request.preferredSlot,
  message: `${client?.name || 'A client'} would like to move their booking from ${day(visit.visitDate)} to ${day(request.preferredDate)} (${request.preferredSlot}).${request.message ? ` "${request.message}"` : ''}`,
  link: `/admin/selections?visitId=${visit._id}`,
  data: { visitId: visit._id, clientId: client?._id || visit.userId },
});
