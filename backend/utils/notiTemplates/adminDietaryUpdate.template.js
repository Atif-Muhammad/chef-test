module.exports = ({ client, allergies, preferences }) => {
  const parts = [];
  if (allergies?.added.length) parts.push(`added allergies: ${allergies.added.join(', ')}`);
  if (allergies?.removed.length) parts.push(`removed allergies: ${allergies.removed.join(', ')}`);
  if (preferences?.added.length || preferences?.removed.length) parts.push('changed dietary preferences');
  return {
    recipientRole: 'admin',
    type: 'dietary_update',
    title: 'Allergy Update',
    previewDate: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    previewTime: '',
    message: `${client?.name || 'A client'} ${parts.join('; ') || 'updated their dietary requirements'}.`,
    link: `/admin/clients/${client?._id}`,
    data: { clientId: client?._id },
  };
};
