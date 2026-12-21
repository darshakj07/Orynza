const express = require('express');
const router = express.Router();
const Product = require('../../model/product');
const Order = require('../../model/order');
const Seller = require('../../model/seller');
const Payout = require('../../model/payout');
const { requireSeller } = require('../../middleware/auth');
const { encryptSensitive, maskAccountNumber } = require('../../utils/crypto');
const { recordAudit, createNotification } = require('../../utils/audit');

// Seller Dashboard Overview (Real MongoDB Analytics)
router.get('/overview', requireSeller, async (req, res) => {
  try {
    const userId = req.user._id;
    const sellerId = req.seller._id;

    const [products, orders, payouts] = await Promise.all([
      Product.find({ createdBy: userId }).populate('category', 'name').lean(),
      Order.find({ seller: userId }).populate('buyer', 'name email').sort({ createdAt: -1 }).lean(),
      Payout.find({ seller: sellerId }).sort({ createdAt: -1 }).lean()
    ]);

    const approvedProducts = products.filter(p => p.approvalStatus === 'Approved').length;
    const pendingProducts = products.filter(p => p.approvalStatus === 'Pending').length;
    const rejectedProducts = products.filter(p => p.approvalStatus === 'Rejected').length;
    const lowStockProducts = products.filter(p => p.stock <= 3);

    const activeOrders = orders.filter(o => o.status !== 'Cancelled');
    const grossRevenue = activeOrders.reduce((s, o) => s + (o.totalPrice || 0), 0);
    const totalCommission = activeOrders.reduce((s, o) => s + (o.commissionAmount || 0), 0);
    const netEarnings = activeOrders.reduce(
      (s, o) => s + (o.sellerNetAmount || Math.max(0, (o.totalPrice || 0) - (o.commissionAmount || 0))),
      0
    );

    const deliveredNet = orders
      .filter(o => o.status === 'Delivered' || o.paymentStatus === 'Completed')
      .reduce(
        (s, o) => s + (o.sellerNetAmount || Math.max(0, (o.totalPrice || 0) - (o.commissionAmount || 0))),
        0
      );

    const paidOrPendingPayouts = payouts
      .filter(p => p.status !== 'Rejected')
      .reduce((s, p) => s + (p.amount || 0), 0);

    const availableBalance = Math.max(0, Math.round(deliveredNet - paidOrPendingPayouts));

    // Sales by day (last 14 days)
    const salesMap = new Map();
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    for (const o of activeOrders) {
      const ts = new Date(o.createdAt).getTime();
      if (ts >= cutoff) {
        const key = new Date(o.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        salesMap.set(key, (salesMap.get(key) || 0) + (o.totalPrice || 0));
      }
    }

    res.json({
      success: true,
      seller: req.seller,
      stats: {
        totalProducts: products.length,
        approvedProducts,
        pendingProducts,
        rejectedProducts,
        lowStockCount: lowStockProducts.length,
        totalOrders: orders.length,
        pendingOrders: orders.filter(o => ['Pending', 'Confirmed', 'Processing'].includes(o.status)).length,
        deliveredOrders: orders.filter(o => o.status === 'Delivered').length,
        grossRevenue,
        totalCommission,
        netEarnings,
        availableBalance,
        commissionRate: req.seller.commissionRate
      },
      lowStockProducts: lowStockProducts.slice(0, 5),
      recentOrders: orders.slice(0, 6),
      salesTrend: Array.from(salesMap.entries()).map(([label, total]) => ({ label, total }))
    });
  } catch (err) {
    console.error('Seller overview error:', err);
    res.status(500).json({ success: false, message: 'Failed to load seller dashboard' });
  }
});

// Seller Products List (all statuses)
router.get('/products', requireSeller, async (req, res) => {
  try {
    const products = await Product.find({ createdBy: req.user._id })
      .populate('category', 'name slug')
      .sort({ createdAt: -1 });
    res.json({ success: true, products });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load products' });
  }
});

// Quick Inventory Update (ownership enforced)
router.patch('/inventory/:id', requireSeller, async (req, res) => {
  try {
    const stock = parseInt(req.body.stock, 10);
    if (Number.isNaN(stock) || stock < 0) {
      return res.status(400).json({ success: false, message: 'Stock must be a non-negative integer.' });
    }
    const product = await Product.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found in your store.' });
    }
    product.stock = stock;
    await product.save();
    res.json({ success: true, message: 'Inventory updated', product });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update inventory' });
  }
});

// Seller Orders & Shipping Management
router.get('/orders', requireSeller, async (req, res) => {
  try {
    const orders = await Order.find({ seller: req.user._id })
      .populate('buyer', 'name email phone')
      .populate('product', 'name images sku')
      .sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load orders' });
  }
});

router.patch('/orders/:orderId/shipping', requireSeller, async (req, res) => {
  try {
    const { status, paymentStatus, carrier, trackingNumber, estimatedDelivery } = req.body;
    const order = await Order.findOne({ _id: req.params.orderId, seller: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found for your store.' });
    }

    if (status === 'Cancelled' && order.status !== 'Cancelled') {
      await Product.findByIdAndUpdate(order.product, { $inc: { stock: order.quantity } });
    }

    if (status) {
      order.status = status;
      if (status === 'Shipped' && !order.shipping.shippedAt) {
        order.shipping.shippedAt = new Date();
      }
      if (status === 'Delivered') {
        order.shipping.deliveredAt = new Date();
        order.paymentStatus = 'Completed';
      }
    }

    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (carrier !== undefined) order.shipping.carrier = carrier;
    if (trackingNumber !== undefined) order.shipping.trackingNumber = trackingNumber;
    if (estimatedDelivery) order.shipping.estimatedDelivery = new Date(estimatedDelivery);

    await order.save();

    await createNotification({
      userId: order.buyer,
      title: `Order ${order.orderNumber} Updated`,
      message: `Your jewellery order status is now ${order.status}${trackingNumber ? ` (Tracking: ${trackingNumber})` : ''}.`,
      type: 'order',
      link: '/account'
    });

    res.json({ success: true, message: 'Order & shipping details updated.', order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update order' });
  }
});

// Payouts & Commission Ledger
router.get('/payouts', requireSeller, async (req, res) => {
  try {
    const [payouts, orders] = await Promise.all([
      Payout.find({ seller: req.seller._id }).sort({ createdAt: -1 }),
      Order.find({ seller: req.user._id, status: { $ne: 'Cancelled' } }).sort({ createdAt: -1 }).lean()
    ]);

    const deliveredNet = orders
      .filter(o => o.status === 'Delivered' || o.paymentStatus === 'Completed')
      .reduce((s, o) => s + (o.sellerNetAmount || 0), 0);
    const totalCommission = orders.reduce((s, o) => s + (o.commissionAmount || 0), 0);
    const totalPaid = payouts.filter(p => p.status === 'Paid').reduce((s, p) => s + p.amount, 0);
    const pendingWithdrawal = payouts
      .filter(p => p.status === 'Requested' || p.status === 'Processing')
      .reduce((s, p) => s + p.amount, 0);
    const availableBalance = Math.max(0, Math.round(deliveredNet - totalPaid - pendingWithdrawal));

    res.json({
      success: true,
      payouts,
      summary: {
        commissionRate: req.seller.commissionRate,
        totalCommission,
        deliveredNet,
        totalPaid,
        pendingWithdrawal,
        availableBalance
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load payouts' });
  }
});

router.post('/payouts/request', requireSeller, async (req, res) => {
  try {
    const amount = Math.round(Number(req.body.amount));
    if (!amount || amount < 500) {
      return res.status(400).json({ success: false, message: 'Minimum withdrawal request is ₹500.' });
    }

    const [payouts, orders] = await Promise.all([
      Payout.find({ seller: req.seller._id, status: { $ne: 'Rejected' } }).lean(),
      Order.find({
        seller: req.user._id,
        $or: [{ status: 'Delivered' }, { paymentStatus: 'Completed' }]
      }).lean()
    ]);

    const deliveredNet = orders.reduce((s, o) => s + (o.sellerNetAmount || 0), 0);
    const claimed = payouts.reduce((s, p) => s + (p.amount || 0), 0);
    const available = Math.max(0, Math.round(deliveredNet - claimed));

    if (amount > available) {
      return res.status(400).json({
        success: false,
        message: `Requested amount exceeds available balance (₹${available.toLocaleString('en-IN')}).`
      });
    }

    const payout = await Payout.create({
      seller: req.seller._id,
      user: req.user._id,
      amount,
      notes: req.body.notes?.trim() || '',
      status: 'Requested'
    });

    await recordAudit({
      req,
      action: 'Seller Payout Requested',
      module: 'payouts',
      targetType: 'Payout',
      targetId: payout._id,
      details: `₹${amount} by ${req.seller.businessName}`
    });

    res.status(201).json({ success: true, message: 'Withdrawal request submitted.', payout });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to request payout' });
  }
});

// Seller Store Profile Customization
router.get('/profile', requireSeller, async (req, res) => {
  res.json({ success: true, seller: req.seller });
});

router.put('/profile', requireSeller, async (req, res) => {
  try {
    const {
      businessName,
      tagline,
      description,
      businessPhone,
      addressLine1,
      city,
      state,
      pincode,
      gstNumber,
      panNumber,
      hallmarkLicenseNo,
      yearsInBusiness,
      jewellerySpecialties,
      accountHolderName,
      bankName,
      accountNumber,
      ifscCode
    } = req.body;

    const seller = await Seller.findById(req.seller._id);
    if (businessName) seller.businessName = businessName.trim();
    if (tagline !== undefined) seller.tagline = tagline.trim();
    if (description !== undefined) seller.description = description.trim();
    if (businessPhone) seller.businessPhone = String(businessPhone).trim();
    if (addressLine1) seller.businessAddress.line1 = addressLine1.trim();
    if (city) seller.businessAddress.city = city.trim();
    if (state) seller.businessAddress.state = state.trim();
    if (pincode) seller.businessAddress.pincode = String(pincode).trim();
    if (gstNumber !== undefined) seller.gstNumber = gstNumber.trim().toUpperCase();
    if (panNumber !== undefined) seller.panNumber = panNumber.trim().toUpperCase();
    if (hallmarkLicenseNo !== undefined) seller.hallmarkLicenseNo = hallmarkLicenseNo.trim();
    if (yearsInBusiness !== undefined) seller.yearsInBusiness = Number(yearsInBusiness) || 0;
    if (Array.isArray(jewellerySpecialties)) seller.jewellerySpecialties = jewellerySpecialties;

    if (accountHolderName) seller.bankDetails.accountHolderName = accountHolderName.trim();
    if (bankName) seller.bankDetails.bankName = bankName.trim();
    if (ifscCode) seller.bankDetails.ifscCode = ifscCode.trim().toUpperCase();
    if (accountNumber && !String(accountNumber).includes('*')) {
      seller.bankDetails.accountNumberEncrypted = encryptSensitive(accountNumber);
      seller.bankDetails.accountNumberMasked = maskAccountNumber(accountNumber);
    }

    await seller.save();
    res.json({ success: true, message: 'Store profile updated.', seller });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update store profile' });
  }
});

// Seller Reviews
router.get('/reviews', requireSeller, async (req, res) => {
  try {
    const products = await Product.find({ createdBy: req.user._id, 'ratings.0': { $exists: true } })
      .select('name images ratings')
      .populate('ratings.userId', 'name')
      .lean();

    const reviews = [];
    for (const p of products) {
      for (const r of p.ratings || []) {
        reviews.push({
          _id: r._id,
          productId: p._id,
          productName: p.name,
          productImage: p.images?.[0] || '',
          buyerName: r.userId?.name || 'Verified Buyer',
          rating: r.rating,
          review: r.review,
          createdAt: r.createdAt
        });
      }
    }
    reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, reviews });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load reviews' });
  }
});

module.exports = router;
