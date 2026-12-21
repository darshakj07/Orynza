const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    slug: {
      type: String,
      lowercase: true,
      trim: true,
      index: true
    },
    sku: {
      type: String,
      trim: true,
      default: ''
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    compareAtPrice: {
      type: Number,
      default: 0
    },
    description: {
      type: String,
      default: ''
    },
    images: {
      type: [String],
      default: []
    },
    stock: {
      type: Number,
      default: 0,
      min: 0
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      default: null
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true
    },

    // Core Luxury Jewellery Attributes
    metalType: {
      type: String,
      enum: ['Gold', 'Diamond', 'Silver', 'Platinum', 'Rose Gold', 'White Gold', 'Mixed'],
      default: 'Gold'
    },
    purity: {
      type: String,
      enum: ['24K', '22K', '18K', '14K', '925 Sterling', '950 Platinum', 'N/A'],
      default: '22K'
    },
    metalWeightGrams: {
      type: Number,
      default: 0,
      min: 0
    },

    // Category-specific luxury jewellery specifications
    specifications: {
      diamondWeightCarat: { type: Number, default: 0 },
      diamondClarity: { type: String, default: '' },
      diamondColor: { type: String, default: '' },
      diamondCut: { type: String, default: '' },
      gemstoneType: { type: String, default: '' },
      gemstoneWeightCarat: { type: Number, default: 0 },
      ringSize: { type: String, default: '' },
      chainLength: { type: String, default: '' },
      bangleSize: { type: String, default: '' },
      hallmarkNumber: { type: String, default: '' },
      certificateAuthority: {
        type: String,
        enum: ['BIS Hallmarked', 'GIA', 'IGI', 'SGL', 'HRD', 'None'],
        default: 'BIS Hallmarked'
      },
      certificateNumber: { type: String, default: '' },
      makingCharges: { type: Number, default: 0 },
      occasion: { type: String, default: '' }
    },

    // Moderation & Approval Workflow
    approvalStatus: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Suspended'],
      default: 'Pending'
    },
    moderationNote: {
      type: String,
      default: ''
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    moderatedAt: {
      type: Date,
      default: null
    },

    // Merchandising & Policies
    isFeatured: { type: Boolean, default: false },
    isBestseller: { type: Boolean, default: false },
    salesCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },
    shippingDays: { type: Number, default: 5 },
    returnPolicyDays: { type: Number, default: 15 },

    ratings: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        rating: { type: Number, required: true, min: 1, max: 5 },
        review: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now }
      }
    ]
  },
  {
    timestamps: true
  }
);

productSchema.index({ approvalStatus: 1, category: 1, price: 1 });
productSchema.index({ approvalStatus: 1, metalType: 1, purity: 1 });
productSchema.index({ createdBy: 1, approvalStatus: 1 });
productSchema.index({ seller: 1, approvalStatus: 1 });
productSchema.index({ isFeatured: 1, isBestseller: 1 });

module.exports = mongoose.model('Product', productSchema);
