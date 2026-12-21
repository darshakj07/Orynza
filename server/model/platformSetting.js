const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    code: { type: String, default: '', uppercase: true },
    discountPercent: { type: Number, default: 0, min: 0, max: 50 },
    isActive: { type: Boolean, default: true }
  },
  { _id: true }
);

const platformSettingSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'global' },
    brandName: { type: String, default: 'Orynza' },
    announcementText: {
      type: String,
      default: 'Complimentary Insured Vault Delivery Across India · BIS Hallmarked & GIA Certified Jewellery'
    },
    defaultCommissionRate: { type: Number, default: 8, min: 0, max: 50 },
    freeShippingThreshold: { type: Number, default: 15000 },
    supportEmail: { type: String, default: 'concierge@orynza.com' },
    campaigns: [campaignSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformSetting', platformSettingSchema);
