module.exports = ({ client, allergies, preferences, requestsChanged }) => {
  const parts = [];
  if (allergies?.added.length) parts.push(`added allergies: ${allergies.added.join(', ')}`);
  if (allergies?.removed.length) parts.push(`removed allergies: ${allergies.removed.join(', ')}`);
  if (preferences?.added.length || preferences?.removed.length) parts.push('changed dietary preferences');
  if (requestsChanged) {
    const text = client?.specialRequests || '';
    parts.push(text ? `changed special requests to "${text.length > 120 ? `${text.slice(0, 117)}...` : text}"` : 'cleared their special requests');
  }
  return {
    recipientRole: 'admin',
    type: 'dietary_update',
    title: allergies ? 'Allergy Update' : preferences ? 'Dietary Update' : 'Special Request Update',
    previewDate: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    previewTime: '',
    message: `${client?.name || 'A client'} ${parts.join('; ') || 'updated their dietary requirements'}.`,
    link: `/admin/clients/${client?._id}`,
    data: { clientId: client?._id },
  };
};
