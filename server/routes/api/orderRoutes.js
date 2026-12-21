const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Order = require('../../model/order');
const Product = require('../../model/product');
const Seller = require('../../model/seller');
const PlatformSetting = require('../../model/platformSetting');
const { updateOrderStatus } = require('../../controller/orderController');
const { salesController } = require('../../controller/productController');
const cartController = require('../../controller/cartController');
const { isLoggedIn } = require('../../middleware/auth');
const { createNotification } = require('../../utils/audit');

router.get('/sales', isLoggedIn, salesController);
router.post('/checkout', isLoggedIn, cartController.processCartOrder);
router.post('/update-status/:orderId', isLoggedIn, updateOrderStatus);

// Razorpay Order Creation (uses merchant credentials when configured)
router.post('/razorpay/create', isLoggedIn, async (req, res) => {
  try {
    const amountInr = Number(req.body.amount);
    if (!amountInr || amountInr <= 0) {
      return res.status(400).json({ success: false, message: 'Valid order amount is required.' });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return res.status(400).json({
        success: false,
        code: 'RAZORPAY_NOT_CONFIGURED',
        message: 'Razorpay merchant credentials are not configured. Please use Cash / Pay on Insured Delivery.'
      });
    }

    const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: Math.round(amountInr * 100),
        currency: 'INR',
        receipt: `orz_${Date.now()}`
      })
    });

    const data = await rzpRes.json();
    if (!rzpRes.ok) {
      return res.status(502).json({
        success: false,
        message: data?.error?.description || 'Failed to initiate Razorpay payment.'
      });
    }

    res.json({ success: true, order: data, keyId });
  } catch (err) {
    console.error('Razorpay create error:', err);
    res.status(500).json({ success: false, message: 'Payment gateway error' });
  }
});

// Razorpay Signature Verification
router.post('/razorpay/verify', isLoggedIn, (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return res.status(400).json({ success: false, message: 'Razorpay secret not configured' });
  }
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expected !== razorpay_signature) {
    return res.status(400).json({ success: false, message: 'Payment signature verification failed.' });
  }
  res.json({ success: true, verified: true });
});

// Buyer Cancel Pending Order
router.post('/:orderId/cancel', isLoggedIn, async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.orderId, buyer: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (!['Pending', 'Confirmed'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Orders that are already ${order.status} cannot be cancelled directly. Please submit a return/refund request.`
      });
    }

    order.status = 'Cancelled';
    await order.save();

    if (order.product && order.quantity > 0) {
      await Product.findByIdAndUpdate(order.product, {
        $inc: { stock: order.quantity, salesCount: -order.quantity }
      });
    }

    await createNotification({
      userId: order.seller,
      title: `Order Cancelled (${order.orderNumber})`,
      message: `Buyer cancelled order ${order.orderNumber} for ${order.productDetails?.name || 'jewellery piece'}. Vault stock has been restored.`,
      type: 'order',
      link: '/seller/orders'
    });

    res.json({ success: true, message: `Order ${order.orderNumber} has been cancelled.`, order });
  } catch (err) {
    console.error('Cancel order error:', err);
    res.status(500).json({ success: false, message: 'Failed to cancel order.' });
  }
});

// Buyer Return / Refund Request
router.post('/:orderId/refund-request', isLoggedIn, async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim().length < 5) {
      return res.status(400).json({ success: false, message: 'Please provide a reason for your return/refund request.' });
    }

    const order = await Order.findOne({ _id: req.params.orderId, buyer: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (order.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Cancelled orders cannot be refunded again.' });
    }
    if (order.refund?.status && order.refund.status !== 'None' && order.refund.status !== 'Rejected') {
      return res.status(400).json({ success: false, message: `Refund is already ${order.refund.status}.` });
    }

    order.refund = {
      status: 'Requested',
      reason: reason.trim(),
      amount: order.totalPrice,
      requestedAt: new Date()
    };
    await order.save();

    await createNotification({
      userId: order.seller,
      title: `Refund Requested (${order.orderNumber})`,
      message: `Buyer requested a return/refund: ${reason.trim()}`,
      type: 'order',
      link: '/seller/orders'
    });

    res.json({ success: true, message: 'Return/refund request submitted for review.', order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to submit refund request.' });
  }
});

// Single-Item Direct Purchase
router.post('/:id', isLoggedIn, async (req, res) => {
  try {
    const { quantity, address, phone, paymentMethod = 'COD' } = req.body;
    const qty = parseInt(quantity, 10) || 0;

    if (qty <= 0) return res.status(400).json({ success: false, message: 'Invalid quantity.' });
    if (!address || address.trim().length < 10) {
      return res.status(400).json({ success: false, message: 'Complete shipping address is required.' });
    }
    if (!phone || !/^[0-9]{10}$/.test(String(phone).trim())) {
      return res.status(400).json({ success: false, message: 'Valid 10-digit mobile number is required.' });
    }

    const product = await Product.findById(req.params.id).populate('seller', 'businessName commissionRate');
    if (!product || product.approvalStatus !== 'Approved') {
      return res.status(404).json({ success: false, message: 'Jewellery piece not available.' });
    }
    if (product.createdBy.toString() === req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You cannot purchase your own store listing.' });
    }
    if (qty > product.stock) {
      return res.status(400).json({ success: false, message: `Only ${product.stock} available in vault.` });
    }

    const settings = await PlatformSetting.findOne({ key: 'global' }).lean();
    const sellerDoc = product.seller || (await Seller.findOne({ user: product.createdBy }).lean());
    const commissionRate = sellerDoc?.commissionRate ?? settings?.defaultCommissionRate ?? 8;
    const totalPrice = qty * product.price;
    const commissionAmount = Math.round((totalPrice * commissionRate) / 100);
    const sellerNetAmount = Math.max(0, totalPrice - commissionAmount);

    product.stock -= qty;
    product.salesCount = (product.salesCount || 0) + qty;
    await product.save();

    const order = await Order.create({
      buyer: req.user._id,
      seller: product.createdBy,
      sellerProfile: sellerDoc?._id || null,
      product: product._id,
      productDetails: {
        name: product.name,
        price: product.price,
        images: product.images,
        metalType: product.metalType,
        purity: product.purity,
        sku: product.sku
      },
      quantity: qty,
      totalPrice,
      commissionRate,
      commissionAmount,
      sellerNetAmount,
      shippingAddress: address.trim(),
      phone: String(phone).trim(),
      paymentMethod,
      status: 'Pending',
      paymentStatus: 'Pending',
      shipping: {
        carrier: 'Sequel Insured Jewellery Logistics',
        estimatedDelivery: new Date(Date.now() + (product.shippingDays || 5) * 24 * 60 * 60 * 1000)
      }
    });

    res.status(201).json({ success: true, message: 'Order placed successfully!', order });
  } catch (err) {
    console.error('Direct order error:', err);
    res.status(500).json({ success: false, message: 'Failed to place order.' });
  }
});

module.exports = router;
