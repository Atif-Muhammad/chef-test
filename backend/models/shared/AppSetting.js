const mongoose = require('mongoose');

// One document (key 'app') holding Chef Missy's booking settings
const AppSettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'app', unique: true },
    // Off: clients plan only through her invitation link or a date she reserved. On: open date picking (48-hour rule).
    allowDateRequests: { type: Boolean, default: false },
    // Her WhatsApp number in international format, digits only (e.g. 9715xxxxxxxx). Used for "contact Chef Missy" links.
    whatsappNumber: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AppSetting', AppSettingSchema);
