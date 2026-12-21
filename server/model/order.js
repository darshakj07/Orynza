const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      index: true,
      default: () => `ORZ-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`
    },
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    sellerProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Seller',
      default: null
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    productDetails: {
      name: String,
      price: Number,
      images: [String],
      metalType: String,
      purity: String,
      sku: String
    },
    quantity: {
      type: Number,
      required: true,
      default: 1,
      min: 1
    },
    totalPrice: {
      type: Number,
      required: true
    },
    commissionRate: {
      type: Number,
      default: 8
    },
    commissionAmount: {
      type: Number,
      default: 0
    },
    sellerNetAmount: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
      default: 'Pending'
    },
    shippingAddress: {
      type: String,
      required: true
    },
    phone: {
      type: String,
      required: true
    },
    paymentMethod: {
      type: String,
      enum: ['Razorpay', 'COD', 'BankTransfer'],
      default: 'COD'
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Completed', 'Failed', 'Refunded'],
      default: 'Pending'
    },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    shipping: {
      carrier: { type: String, default: 'Sequel Insured Jewellery Logistics' },
      trackingNumber: { type: String, default: '' },
      estimatedDelivery: { type: Date, default: null },
      shippedAt: { type: Date, default: null },
      deliveredAt: { type: Date, default: null }
    },
    refund: {
      status: {
        type: String,
        enum: ['None', 'Requested', 'Approved', 'Rejected', 'Processed'],
        default: 'None'
      },
      reason: { type: String, default: '' },
      amount: { type: Number, default: 0 },
      requestedAt: { type: Date, default: null },
      resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      resolvedAt: { type: Date, default: null },
      adminNote: { type: String, default: '' }
    }
  },
  {
    timestamps: true
  }
);

orderSchema.index({ buyer: 1, createdAt: -1 });
orderSchema.index({ seller: 1, createdAt: -1 });
orderSchema.index({ status: 1, paymentStatus: 1 });
orderSchema.index({ 'refund.status': 1 });

module.exports = mongoose.model('Order', orderSchema);
