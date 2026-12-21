const mongoose = require('mongoose');

const sellerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true
    },
    businessName: {
      type: String,
      required: true,
      trim: true
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    tagline: {
      type: String,
      default: 'Fine Handcrafted Jewellery House',
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    businessEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    businessPhone: {
      type: String,
      required: true,
      trim: true
    },
    businessAddress: {
      line1: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pincode: { type: String, required: true, trim: true }
    },
    gstNumber: {
      type: String,
      default: '',
      uppercase: true,
      trim: true
    },
    panNumber: {
      type: String,
      default: '',
      uppercase: true,
      trim: true
    },
    bankDetails: {
      accountHolderName: { type: String, default: '', trim: true },
      bankName: { type: String, default: '', trim: true },
      accountNumberEncrypted: { type: String, default: '', select: false },
      accountNumberMasked: { type: String, default: '' },
      ifscCode: { type: String, default: '', uppercase: true, trim: true }
    },
    verificationDocuments: [
      {
        label: { type: String, default: 'Business Certificate' },
        url: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now }
      }
    ],
    jewellerySpecialties: {
      type: [String],
      default: ['Gold Jewellery', 'Diamond Jewellery']
    },
    yearsInBusiness: {
      type: Number,
      default: 1,
      min: 0
    },
    hallmarkLicenseNo: {
      type: String,
      default: '',
      trim: true
    },
    logo: {
      type: String,
      default: ''
    },
    banner: {
      type: String,
      default: ''
    },
    verificationStatus: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Suspended'],
      default: 'Pending'
    },
    verificationNotes: {
      type: String,
      default: ''
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    commissionRate: {
      type: Number,
      default: 8,
      min: 0,
      max: 50
    },
    isFeaturedHouse: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

sellerSchema.index({ verificationStatus: 1 });
sellerSchema.index({ isFeaturedHouse: 1 });

module.exports = mongoose.model('Seller', sellerSchema);
