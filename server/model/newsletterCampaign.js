const mongoose = require('mongoose');

const newsletterCampaignSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: true,
      trim: true
    },
    body: {
      type: String,
      required: true
    },
    recipientCount: {
      type: Number,
      default: 0
    },
    deliveredCount: {
      type: Number,
      default: 0
    },
    failedCount: {
      type: Number,
      default: 0
    },
    deliveryMode: {
      type: String,
      enum: ['smtp', 'in-app', 'mixed'],
      default: 'in-app'
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    sentByName: {
      type: String,
      default: 'Admin'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('NewsletterCampaign', newsletterCampaignSchema);
