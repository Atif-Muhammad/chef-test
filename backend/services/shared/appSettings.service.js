const AppSetting = require('../../models/shared/AppSetting');

const DEFAULTS = { allowDateRequests: false, whatsappNumber: '' };

async function getAppSettings() {
  const doc = await AppSetting.findOne({ key: 'app' }).lean();
  return { ...DEFAULTS, ...(doc ? { allowDateRequests: doc.allowDateRequests, whatsappNumber: doc.whatsappNumber || '' } : {}) };
}

async function updateAppSettings(changes) {
  const doc = await AppSetting.findOneAndUpdate({ key: 'app' }, { $set: changes }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  return { allowDateRequests: doc.allowDateRequests, whatsappNumber: doc.whatsappNumber || '' };
}

const whatsappLink = (number) => (number ? `https://wa.me/${number}` : '');

module.exports = { getAppSettings, updateAppSettings, whatsappLink };
