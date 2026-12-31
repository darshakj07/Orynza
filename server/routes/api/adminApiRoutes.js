const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const {
  ALL_PERMISSIONS,
  hasPermission,
  hasAnyPermission,
  isSuperAdmin,
  isAnyStaff,
  invalidateUserCache
} = require('../../middleware/auth');
const upload = require('../../middleware/upload');
const productSchema = require('../../validations/productValidation');
const Product = require('../../model/product');
const User = require('../../model/user');
const Seller = require('../../model/seller');
const Category = require('../../model/category');
const Order = require('../../model/order');
const Payout = require('../../model/payout');
const Visit = require('../../model/visit');
const AuditLog = require('../../model/auditLog');
const Contact = require('../../model/contact');
const PlatformSetting = require('../../model/platformSetting');
const Newsletter = require('../../model/newsletter');
const NewsletterCampaign = require('../../model/newsletterCampaign');
const { slugify } = require('../../utils/crypto');
const { recordAudit, createNotification } = require('../../utils/audit');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getMailTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

function handleProductUpload(req, res, next) {
  upload.array('images', 6)(req, res, err => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    next();
  });
}

function parseSpecifications(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

// =========================================================================
// ADMIN & PERMITTED SUB-ADMIN PRODUCT CREATION & UPDATES
// Super Admin always allowed; Admin & Sub-Admin require 'productManagement'
// =========================================================================
router.post('/products', hasPermission('productManagement'), handleProductUpload, async (req, res) => {
  try {
    const specs = parseSpecifications(req.body.specifications);
    const bodyForValidation = {
      name: req.body.name,
      price: Number(req.body.price),
      compareAtPrice: req.body.compareAtPrice ? Number(req.body.compareAtPrice) : 0,
      description: req.body.description || '',
      stock: parseInt(req.body.stock, 10),
      category: req.body.category,
      metalType: req.body.metalType || 'Gold',
      purity: req.body.purity || '22K',
      metalWeightGrams: req.body.metalWeightGrams ? Number(req.body.metalWeightGrams) : 0,
      sku: req.body.sku || '',
      shippingDays: req.body.shippingDays ? parseInt(req.body.shippingDays, 10) : 5,
      returnPolicyDays: req.body.returnPolicyDays ? parseInt(req.body.returnPolicyDays, 10) : 15,
      specifications: specs
    };

    const { error } = productSchema.validate(bodyForValidation);
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const categoryExists = await Category.findById(req.body.category);
    if (!categoryExists || categoryExists.isActive === false) {
      return res.status(400).json({ success: false, message: 'Please select a valid active jewellery category.' });
    }

    const uploadedImages = (req.files || []).map(f => `/uploads/${f.filename}`);
    let urlImages = [];
    if (req.body.imageUrls) {
      urlImages = Array.isArray(req.body.imageUrls)
        ? req.body.imageUrls
        : String(req.body.imageUrls)
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
    }
    const finalImages = [...uploadedImages, ...urlImages].slice(0, 6);

    const requestedStatus = ['Approved', 'Pending'].includes(req.body.approvalStatus)
      ? req.body.approvalStatus
      : 'Approved';

    const created = await Product.create({
      name: bodyForValidation.name.trim(),
      slug: `${slugify(bodyForValidation.name)}-${Math.floor(1000 + Math.random() * 9000)}`,
      sku: bodyForValidation.sku.trim() || `ORZ-${Date.now().toString().slice(-6)}`,
      price: bodyForValidation.price,
      compareAtPrice: bodyForValidation.compareAtPrice,
      description: bodyForValidation.description,
      stock: bodyForValidation.stock,
      category: categoryExists._id,
      metalType: bodyForValidation.metalType,
      purity: bodyForValidation.purity,
      metalWeightGrams: bodyForValidation.metalWeightGrams,
      shippingDays: bodyForValidation.shippingDays,
      returnPolicyDays: bodyForValidation.returnPolicyDays,
      specifications: {
        diamondWeightCarat: Number(specs.diamondWeightCarat) || 0,
        diamondClarity: specs.diamondClarity || '',
        diamondColor: specs.diamondColor || '',
        diamondCut: specs.diamondCut || '',
        gemstoneType: specs.gemstoneType || '',
        gemstoneWeightCarat: Number(specs.gemstoneWeightCarat) || 0,
        ringSize: specs.ringSize || '',
        chainLength: specs.chainLength || '',
        bangleSize: specs.bangleSize || '',
        hallmarkNumber: specs.hallmarkNumber || '',
        certificateAuthority: specs.certificateAuthority || 'BIS Hallmarked',
        certificateNumber: specs.certificateNumber || '',
        makingCharges: Number(specs.makingCharges) || 0,
        occasion: specs.occasion || ''
      },
      images: finalImages,
      createdBy: req.user._id,
      seller: null,
      approvalStatus: requestedStatus,
      moderatedBy: requestedStatus === 'Approved' ? req.user._id : null,
      moderatedAt: requestedStatus === 'Approved' ? new Date() : null,
      isFeatured: req.body.isFeatured === true || req.body.isFeatured === 'true',
      isBestseller: req.body.isBestseller === true || req.body.isBestseller === 'true'
    });

    await recordAudit({
      req,
      action: 'Created Jewellery Product',
      module: 'products',
      targetType: 'Product',
      targetId: created._id,
      details: `${created.name} (${requestedStatus})`
    });

    const populated = await Product.findById(created._id)
      .populate('category', 'name slug')
      .populate('createdBy', 'name email role');

    res.status(201).json({
      success: true,
      message:
        requestedStatus === 'Approved'
          ? 'Jewellery piece published to the Orynza catalogue!'
          : 'Jewellery piece saved as Pending review.',
      product: populated
    });
  } catch (err) {
    console.error('Admin create product error:', err);
    res.status(500).json({ success: false, message: 'Failed to create jewellery listing.' });
  }
});

router.put('/products/:id', hasPermission('productManagement'), handleProductUpload, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const specs = req.body.specifications ? parseSpecifications(req.body.specifications) : product.specifications;
    const updateData = {
      name: req.body.name !== undefined ? String(req.body.name).trim() : product.name,
      price: req.body.price !== undefined ? Number(req.body.price) : product.price,
      compareAtPrice: req.body.compareAtPrice !== undefined ? Number(req.body.compareAtPrice) : product.compareAtPrice,
      description: req.body.description !== undefined ? req.body.description : product.description,
      stock: req.body.stock !== undefined ? Math.max(0, parseInt(req.body.stock, 10) || 0) : product.stock,
      category: req.body.category || product.category,
      metalType: req.body.metalType || product.metalType,
      purity: req.body.purity || product.purity,
      metalWeightGrams: req.body.metalWeightGrams !== undefined ? Number(req.body.metalWeightGrams) : product.metalWeightGrams,
      specifications: specs
    };

    if (req.files && req.files.length > 0) {
      updateData.images = req.files.map(f => `/uploads/${f.filename}`);
    }

    const updated = await Product.findByIdAndUpdate(product._id, updateData, { returnDocument: 'after' })
      .populate('category', 'name slug')
      .populate('seller', 'businessName slug')
      .populate('createdBy', 'name email role');

    await recordAudit({
      req,
      action: 'Updated Product',
      module: 'products',
      targetType: 'Product',
      targetId: product._id,
      details: `${updated.name} (Stock: ${updated.stock}, Price: ₹${updated.price})`
    });

    res.json({ success: true, message: 'Jewellery product updated.', product: updated });
  } catch (err) {
    console.error('Admin update product error:', err);
    res.status(500).json({ success: false, message: 'Failed to update product.' });
  }
});

// ================= PLATFORM ANALYTICS DASHBOARD =================
router.get('/dashboard', hasPermission('dashboardAccess'), async (req, res) => {
  try {
    const [
      totalProducts,
      pendingProducts,
      approvedProducts,
      totalSellers,
      pendingSellers,
      approvedSellers,
      totalBuyers,
      totalOrders,
      pendingRefunds,
      pendingPayouts,
      totalVisits,
      inquiriesCount,
      revenueAgg,
      salesByDay,
      categoryStats,
      recentOrders,
      recentAudits
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ approvalStatus: 'Pending' }),
      Product.countDocuments({ approvalStatus: 'Approved' }),
      Seller.countDocuments(),
      Seller.countDocuments({ verificationStatus: 'Pending' }),
      Seller.countDocuments({ verificationStatus: 'Approved' }),
      User.countDocuments({ role: { $in: ['buyer', 'user'] } }),
      Order.countDocuments(),
      Order.countDocuments({ 'refund.status': 'Requested' }),
      Payout.countDocuments({ status: 'Requested' }),
      Visit.countDocuments(),
      Contact.countDocuments(),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        {
          $group: {
            _id: null,
            gmv: { $sum: '$totalPrice' },
            commissions: { $sum: '$commissionAmount' }
          }
        }
      ]),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
            status: { $ne: 'Cancelled' }
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            label: { $first: { $dateToString: { format: '%d %b', date: '$createdAt' } } },
            total: { $sum: '$totalPrice' },
            commissions: { $sum: '$commissionAmount' },
            orders: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Product.aggregate([
        { $match: { approvalStatus: 'Approved' } },
        {
          $lookup: {
            from: 'categories',
            localField: 'category',
            foreignField: '_id',
            as: 'cat'
          }
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $group: { _id: { $ifNull: ['$cat.name', 'Uncategorized'] }, count: { $sum: 1 } } },
        { $project: { _id: 0, category: '$_id', count: 1 } },
        { $sort: { count: -1 } }
      ]),
      Order.find()
        .populate('buyer', 'name email')
        .populate('sellerProfile', 'businessName')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(10).lean()
    ]);

    res.json({
      success: true,
      stats: {
        totalProducts,
        pendingProducts,
        approvedProducts,
        totalSellers,
        pendingSellers,
        approvedSellers,
        totalBuyers,
        totalOrders,
        pendingRefunds,
        pendingPayouts,
        totalVisits,
        inquiriesCount,
        gmv: revenueAgg[0]?.gmv || 0,
        platformCommissions: revenueAgg[0]?.commissions || 0
      },
      salesByDay,
      categoryStats,
      recentOrders,
      recentAudits
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).json({ success: false, message: 'Failed to load analytics' });
  }
});

// ================= STAFF & PERMISSION MANAGEMENT (SUPER ADMIN ONLY) =================
router.get('/staff', isSuperAdmin, async (req, res) => {
  try {
    const staff = await User.find({ role: { $in: ['superadmin', 'admin', 'subadmin'] } })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json({ success: true, staff, allPermissions: ALL_PERMISSIONS });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load staff accounts' });
  }
});

router.post('/staff', isSuperAdmin, async (req, res) => {
  try {
    const { name, email, phone, password, role, permissions } = req.body;
    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, phone, and password are required.' });
    }
    if (!['admin', 'subadmin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Staff role must be admin or subadmin.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email is already in use.' });
    }

    const validPerms = (Array.isArray(permissions) ? permissions : []).filter(p => ALL_PERMISSIONS.includes(p));
    const hashedPassword = await bcrypt.hash(password, 10);

    const created = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      password: hashedPassword,
      role,
      permissions: validPerms
    });

    await recordAudit({
      req,
      action: `Created ${role} account`,
      module: 'permissions',
      targetType: 'User',
      targetId: created._id,
      details: `${created.email} (${validPerms.join(', ')})`
    });

    const sanitized = created.toObject();
    delete sanitized.password;
    res.status(201).json({ success: true, message: `${role} account created.`, user: sanitized });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to create staff account.' });
  }
});

router.put('/staff/:id/permissions', isSuperAdmin, async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'Staff member not found.' });
    if (target.role === 'superadmin') {
      return res.status(403).json({ success: false, message: 'Super Admin permissions cannot be altered.' });
    }

    const { role, permissions } = req.body;
    if (role && ['admin', 'subadmin'].includes(role)) {
      target.role = role;
    }
    if (Array.isArray(permissions)) {
      target.permissions = permissions.filter(p => ALL_PERMISSIONS.includes(p));
    }
    await target.save();
    invalidateUserCache(target._id);

    await recordAudit({
      req,
      action: 'Updated Staff Permissions',
      module: 'permissions',
      targetType: 'User',
      targetId: target._id,
      details: `${target.email} -> ${target.role} [${target.permissions.join(', ')}]`
    });

    const sanitized = target.toObject();
    delete sanitized.password;
    res.json({ success: true, message: 'Permissions updated.', user: sanitized });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update permissions.' });
  }
});

// ================= SELLER VERIFICATION & MANAGEMENT =================
router.get('/sellers', hasPermission('sellerManagement'), async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'All') {
      filter.verificationStatus = req.query.status;
    }
    const sellers = await Seller.find(filter)
      .populate('user', 'name email phone isBlocked createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const productCounts = await Product.aggregate([
      { $group: { _id: '$seller', total: { $sum: 1 }, approved: { $sum: { $cond: [{ $eq: ['$approvalStatus', 'Approved'] }, 1, 0] } } } }
    ]);
    const countMap = new Map(productCounts.map(c => [String(c._id), c]));

    const enriched = sellers.map(s => ({
      ...s,
      productStats: countMap.get(String(s._id)) || { total: 0, approved: 0 }
    }));
    res.json({ success: true, sellers: enriched });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load sellers' });
  }
});

router.post('/sellers/:id/verify', hasPermission('sellerManagement'), async (req, res) => {
  try {
    const { status, notes = '', commissionRate, isFeaturedHouse } = req.body;
    if (!['Approved', 'Rejected', 'Suspended', 'Pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid verification status.' });
    }

    const seller = await Seller.findById(req.params.id);
    if (!seller) return res.status(404).json({ success: false, message: 'Seller not found.' });

    seller.verificationStatus = status;
    seller.verificationNotes = notes;
    if (status === 'Approved') {
      seller.verifiedBy = req.user._id;
      seller.verifiedAt = new Date();
    }
    if (commissionRate !== undefined && req.user.role === 'superadmin') {
      seller.commissionRate = Math.min(50, Math.max(0, Number(commissionRate)));
    }
    if (typeof isFeaturedHouse === 'boolean') {
      seller.isFeaturedHouse = isFeaturedHouse;
    }

    await seller.save();

    await createNotification({
      userId: seller.user,
      title: `Seller Application ${status}`,
      message: notes || `Your jewellery house "${seller.businessName}" status is now ${status}.`,
      type: 'seller',
      link: '/seller/dashboard'
    });

    await recordAudit({
      req,
      action: `Seller ${status}`,
      module: 'sellers',
      targetType: 'Seller',
      targetId: seller._id,
      details: `${seller.businessName} (${notes || 'No notes'})`
    });

    res.json({ success: true, message: `Seller marked as ${status}.`, seller });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update seller status.' });
  }
});

// ================= PRODUCT MODERATION & MANAGEMENT WORKFLOW =================
router.get('/products', hasAnyPermission(['productModeration', 'productManagement']), async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'All') {
      filter.approvalStatus = req.query.status;
    }
    const products = await Product.find(filter)
      .populate('createdBy', 'name email')
      .populate('seller', 'businessName slug verificationStatus')
      .populate('category', 'name slug')
      .sort({ createdAt: -1 });
    res.json({ success: true, products });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load products' });
  }
});

router.post('/products/:id/moderate', hasPermission('productModeration'), async (req, res) => {
  try {
    const { status, moderationNote = '', isFeatured, isBestseller } = req.body;
    if (!['Approved', 'Rejected', 'Suspended', 'Pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid approval status.' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    product.approvalStatus = status;
    product.moderationNote = moderationNote;
    product.moderatedBy = req.user._id;
    product.moderatedAt = new Date();
    if (typeof isFeatured === 'boolean') product.isFeatured = isFeatured;
    if (typeof isBestseller === 'boolean') product.isBestseller = isBestseller;

    await product.save();

    await createNotification({
      userId: product.createdBy,
      title: `Listing ${status}: ${product.name}`,
      message: moderationNote || `Your jewellery listing "${product.name}" has been ${status.toLowerCase()}.`,
      type: 'approval',
      link: '/seller/products'
    });

    await recordAudit({
      req,
      action: `Product ${status}`,
      module: 'products',
      targetType: 'Product',
      targetId: product._id,
      details: `${product.name} — ${moderationNote || 'Moderation complete'}`
    });

    res.json({ success: true, message: `Product ${status.toLowerCase()} successfully.`, product });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Moderation update failed.' });
  }
});

router.delete('/products/:id', hasAnyPermission(['productModeration', 'productManagement']), async (req, res) => {
  try {
    const target = await Product.findByIdAndDelete(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'Product not found.' });

    await recordAudit({
      req,
      action: 'Removed Inappropriate Listing',
      module: 'products',
      targetType: 'Product',
      targetId: target._id,
      details: target.name
    });

    res.json({ success: true, message: 'Listing removed from platform.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to remove listing.' });
  }
});

// ================= ORDERS & REFUNDS =================
router.get('/orders', hasPermission('orderManagement'), async (req, res) => {
  try {
    const orders = await Order.find({})
      .populate('buyer', 'name email phone')
      .populate('seller', 'name email')
      .populate('sellerProfile', 'businessName')
      .sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load orders' });
  }
});

router.patch('/orders/:id/status', hasPermission('orderManagement'), async (req, res) => {
  try {
    const { status, paymentStatus, trackingNumber, carrier } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status.' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    if (status === 'Cancelled' && order.status !== 'Cancelled' && order.product && order.quantity > 0) {
      await Product.findByIdAndUpdate(order.product, { $inc: { stock: order.quantity } });
    }

    if (status) {
      order.status = status;
      if (status === 'Shipped' && !order.shipping?.shippedAt) {
        order.shipping = { ...(order.shipping || {}), shippedAt: new Date() };
      }
      if (status === 'Delivered') {
        order.shipping = { ...(order.shipping || {}), deliveredAt: new Date() };
        order.paymentStatus = 'Completed';
      }
    }
    if (paymentStatus && ['Pending', 'Completed', 'Failed', 'Refunded'].includes(paymentStatus)) {
      order.paymentStatus = paymentStatus;
    }
    if (trackingNumber !== undefined) {
      order.shipping = { ...(order.shipping || {}), trackingNumber: String(trackingNumber).trim() };
    }
    if (carrier !== undefined) {
      order.shipping = { ...(order.shipping || {}), carrier: String(carrier).trim() };
    }

    await order.save();

    await createNotification({
      userId: order.buyer,
      title: `Order ${order.orderNumber} Updated`,
      message: `Your jewellery order status is now ${order.status}${trackingNumber ? ` (Tracking: ${trackingNumber})` : ''}.`,
      type: 'order',
      link: '/account?tab=orders'
    });

    await recordAudit({
      req,
      action: `Order ${order.status}`,
      module: 'orders',
      targetType: 'Order',
      targetId: order._id,
      details: `${order.orderNumber} -> ${order.status} (${order.paymentStatus})`
    });

    res.json({ success: true, message: `Order updated to ${order.status}.`, order });
  } catch (err) {
    console.error('Admin order update error:', err);
    res.status(500).json({ success: false, message: 'Failed to update order status.' });
  }
});

router.post('/orders/:id/refund', hasPermission('refundManagement'), async (req, res) => {
  try {
    const { decision, adminNote = '' } = req.body;
    if (!['Approved', 'Rejected', 'Processed'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision must be Approved, Rejected, or Processed.' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    order.refund.status = decision;
    order.refund.adminNote = adminNote;
    order.refund.resolvedBy = req.user._id;
    order.refund.resolvedAt = new Date();

    if (decision === 'Processed') {
      order.paymentStatus = 'Refunded';
      order.status = 'Cancelled';
    }
    await order.save();

    await createNotification({
      userId: order.buyer,
      title: `Refund ${decision} (${order.orderNumber})`,
      message: adminNote || `Your refund request has been marked as ${decision}.`,
      type: 'order',
      link: '/account'
    });

    await recordAudit({
      req,
      action: `Refund ${decision}`,
      module: 'refunds',
      targetType: 'Order',
      targetId: order._id,
      details: `${order.orderNumber} — ${adminNote}`
    });

    res.json({ success: true, message: `Refund marked as ${decision}.`, order });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to resolve refund.' });
  }
});

// ================= PAYOUTS MANAGEMENT =================
router.get('/payouts', hasPermission('payoutManagement'), async (req, res) => {
  try {
    const payouts = await Payout.find({})
      .populate('seller', 'businessName bankDetails')
      .populate('user', 'name email')
      .sort({ createdAt: -1 });
    res.json({ success: true, payouts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load payouts' });
  }
});

router.post('/payouts/:id/process', hasPermission('payoutManagement'), async (req, res) => {
  try {
    const { status, referenceId = '', notes = '' } = req.body;
    if (!['Processing', 'Paid', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid payout status.' });
    }
    const payout = await Payout.findById(req.params.id);
    if (!payout) return res.status(404).json({ success: false, message: 'Payout not found.' });

    payout.status = status;
    payout.referenceId = referenceId;
    if (notes) payout.notes = notes;
    payout.processedBy = req.user._id;
    payout.processedAt = new Date();
    await payout.save();

    await createNotification({
      userId: payout.user,
      title: `Payout ${status}`,
      message: `Your withdrawal of ₹${payout.amount.toLocaleString('en-IN')} is now ${status}${referenceId ? ` (Ref: ${referenceId})` : ''}.`,
      type: 'payout',
      link: '/seller/payments'
    });

    await recordAudit({
      req,
      action: `Payout ${status}`,
      module: 'payouts',
      targetType: 'Payout',
      targetId: payout._id,
      details: `₹${payout.amount} Ref: ${referenceId}`
    });

    res.json({ success: true, message: `Payout updated to ${status}.`, payout });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to process payout.' });
  }
});

// ================= BUYERS & USERS MANAGEMENT =================
router.get('/users', hasPermission('userManagement'), async (req, res) => {
  try {
    const users = await User.find({}).select('-password').sort({ createdAt: -1 });
    res.json({ success: true, users, allPermissions: ALL_PERMISSIONS });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load users' });
  }
});

router.post('/users/:id/block', hasPermission('userManagement'), async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });
    if (target.role === 'superadmin') {
      return res.status(403).json({ success: false, message: 'Cannot suspend a Super Admin.' });
    }
    if (req.user.role !== 'superadmin' && (target.role === 'admin' || target.role === 'subadmin')) {
      return res.status(403).json({ success: false, message: 'Only Super Admin can suspend administrative staff.' });
    }

    target.isBlocked = true;
    target.blockReason = req.body.blockReason?.trim() || 'Policy violation';
    await target.save();
    invalidateUserCache(target._id);

    await recordAudit({
      req,
      action: 'Suspended User',
      module: 'users',
      targetType: 'User',
      targetId: target._id,
      details: `${target.email} — ${target.blockReason}`
    });

    res.json({ success: true, message: `${target.name} suspended.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to suspend user.' });
  }
});

router.post('/users/:id/unblock', hasPermission('userManagement'), async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });
    target.isBlocked = false;
    target.blockReason = '';
    await target.save();
    invalidateUserCache(target._id);

    await recordAudit({
      req,
      action: 'Reactivated User',
      module: 'users',
      targetType: 'User',
      targetId: target._id,
      details: target.email
    });

    res.json({ success: true, message: `${target.name} reactivated.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to reactivate user.' });
  }
});

// ================= CATEGORIES =================
router.get('/categories', isAnyStaff, async (req, res) => {
  try {
    const categories = await Category.find({ isActive: { $ne: false } })
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    const counts = await Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]);
    const map = new Map(counts.map(c => [String(c._id), c.count]));
    res.json({
      success: true,
      categories: categories.map(c => ({ ...c, productCount: map.get(String(c._id)) || 0 }))
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load categories' });
  }
});

router.post('/categories', hasPermission('categoryManagement'), async (req, res) => {
  try {
    const { name, description, displayOrder } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }
    const existing = await Category.findOne({ name: new RegExp(`^${name.trim()}$`, 'i') });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Category already exists.' });
    }
    const category = await Category.create({
      name: name.trim(),
      slug: slugify(name),
      description: description?.trim() || '',
      displayOrder: Number(displayOrder) || 50,
      isActive: true
    });
    await recordAudit({ req, action: 'Created Category', module: 'categories', targetType: 'Category', targetId: category._id, details: category.name });
    res.status(201).json({ success: true, message: 'Category created.', category });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to create category.' });
  }
});

router.delete('/categories/:id', hasPermission('categoryManagement'), async (req, res) => {
  try {
    const inUse = await Product.findOne({ category: req.params.id });
    if (inUse) {
      return res.status(400).json({ success: false, message: 'Cannot delete a category with active listings.' });
    }
    await Category.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Category deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to delete category.' });
  }
});

// ================= PLATFORM SETTINGS & CAMPAIGNS =================
router.get('/settings', hasPermission('contentManagement'), async (req, res) => {
  const settings = await PlatformSetting.findOne({ key: 'global' });
  res.json({ success: true, settings });
});

router.put('/settings', isSuperAdmin, async (req, res) => {
  try {
    const { announcementText, defaultCommissionRate, freeShippingThreshold, supportEmail, campaigns } = req.body;
    const settings = await PlatformSetting.findOneAndUpdate(
      { key: 'global' },
      {
        ...(announcementText !== undefined ? { announcementText } : {}),
        ...(defaultCommissionRate !== undefined ? { defaultCommissionRate: Number(defaultCommissionRate) } : {}),
        ...(freeShippingThreshold !== undefined ? { freeShippingThreshold: Number(freeShippingThreshold) } : {}),
        ...(supportEmail !== undefined ? { supportEmail } : {}),
        ...(Array.isArray(campaigns) ? { campaigns } : {})
      },
      { upsert: true, returnDocument: 'after' }
    );
    await recordAudit({ req, action: 'Updated Platform Settings', module: 'settings', details: `Commission: ${settings.defaultCommissionRate}%` });
    res.json({ success: true, message: 'Platform settings saved.', settings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update settings.' });
  }
});

// ================= AUDIT LOGS, SUPPORT TICKETS & NEWSLETTER =================
router.get('/audit-logs', hasPermission('reportsAnalytics'), async (req, res) => {
  const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(150).lean();
  res.json({ success: true, logs });
});

async function listTicketsHandler(req, res) {
  try {
    const { status, q } = req.query;
    const filter = {};
    if (status && status !== 'All') filter.status = status;
    if (q && String(q).trim()) {
      const rx = new RegExp(String(q).trim(), 'i');
      filter.$or = [
        { ticketNumber: rx },
        { name: rx },
        { email: rx },
        { subject: rx },
        { orderNumber: rx },
        { category: rx }
      ];
    }

    const [tickets, statusCounts] = await Promise.all([
      Contact.find(filter).sort({ createdAt: -1 }).lean(),
      Contact.aggregate([{ $group: { _id: { $ifNull: ['$status', 'Open'] }, count: { $sum: 1 } } }])
    ]);

    const countMap = new Map(statusCounts.map(c => [c._id, c.count]));
    const counts = {
      total: Array.from(countMap.values()).reduce((a, b) => a + b, 0),
      open: countMap.get('Open') || 0,
      inProgress: countMap.get('In Progress') || 0,
      resolved: countMap.get('Resolved') || 0,
      closed: countMap.get('Closed') || 0
    };

    res.json({ success: true, tickets, messages: tickets, counts });
  } catch (err) {
    console.error('Admin tickets list error:', err);
    res.status(500).json({ success: false, message: 'Failed to load support tickets.' });
  }
}

router.get('/messages', hasPermission('customerSupport'), listTicketsHandler);
router.get('/tickets', hasPermission('customerSupport'), listTicketsHandler);

async function resolveTicketHandler(req, res) {
  try {
    const { status = 'Resolved', adminReply = '' } = req.body;
    const allowed = ['Open', 'In Progress', 'Resolved', 'Closed'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid ticket status.' });
    }
    if ((status === 'Resolved' || status === 'Closed') && String(adminReply).trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Please write a resolution message before marking this ticket resolved.'
      });
    }

    const ticket = await Contact.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Support ticket not found.' });
    }

    ticket.status = status;
    if (adminReply !== undefined) {
      ticket.adminReply = String(adminReply).trim();
    }
    if (status === 'Resolved' || status === 'Closed') {
      ticket.resolvedBy = req.user._id;
      ticket.resolvedByName = req.user.name || 'Orynza Admin';
      ticket.resolvedAt = new Date();
    }
    await ticket.save();

    // Notify linked user in-app if registered
    let targetUserId = ticket.user;
    if (!targetUserId && ticket.email) {
      const matchedUser = await User.findOne({ email: ticket.email.toLowerCase() }).select('_id').lean();
      if (matchedUser) targetUserId = matchedUser._id;
    }
    if (targetUserId) {
      createNotification({
        userId: targetUserId,
        title: `Ticket ${ticket.ticketNumber || ''} — ${status}`,
        message: ticket.adminReply || `Your support inquiry "${ticket.subject}" is now ${status}.`,
        type: 'system',
        link: '/account?tab=support'
      }).catch(() => {});
    }

    // Best-effort resolution email to the customer
    const transporter = getMailTransporter();
    if (transporter && ticket.email && ticket.adminReply) {
      transporter
        .sendMail({
          from: `"Orynza Client Care" <${process.env.EMAIL_USER}>`,
          to: ticket.email,
          subject: `Update on Ticket ${ticket.ticketNumber || ''}: ${ticket.subject}`,
          html: `
            <div style="background:#FAF7F0;padding:24px;font-family:Georgia,serif;">
              <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E5D6B8;">
                <div style="background:#111111;padding:22px;text-align:center;border-bottom:2px solid #C6A15B;">
                  <p style="margin:0;color:#D4AF76;letter-spacing:4px;font-size:11px;text-transform:uppercase;">Orynza Fine Jewellery</p>
                  <h2 style="margin:6px 0 0;color:#FAF7F0;font-weight:400;font-size:20px;">Support Ticket ${escapeHtml(status)}</h2>
                </div>
                <div style="padding:24px;font-family:sans-serif;font-size:13px;color:#24211D;line-height:1.7;">
                  <p>Dear ${escapeHtml(ticket.name)},</p>
                  <p>Our Client Care team has updated your ticket <strong>${escapeHtml(ticket.ticketNumber || '')}</strong> regarding <strong>${escapeHtml(ticket.subject)}</strong>:</p>
                  <div style="background:#FAF7F0;border-left:3px solid #C6A15B;padding:16px;margin:16px 0;">
                    ${escapeHtml(ticket.adminReply).replace(/\n/g, '<br/>')}
                  </div>
                  <p style="font-size:12px;color:#665E52;">Status: <strong>${escapeHtml(status)}</strong> · Handled by ${escapeHtml(req.user.name || 'Orynza Concierge')}</p>
                </div>
              </div>
            </div>
          `
        })
        .catch(mailErr => console.warn('Ticket resolution email skipped:', mailErr.message));
    }

    await recordAudit({
      req,
      action: `Ticket ${status}`,
      module: 'support',
      targetType: 'Contact',
      targetId: ticket._id,
      details: `${ticket.ticketNumber || ticket._id} (${ticket.email})`
    });

    res.json({
      success: true,
      message: `Ticket ${ticket.ticketNumber || ''} marked as ${status}.`,
      ticket
    });
  } catch (err) {
    console.error('Resolve ticket error:', err);
    res.status(500).json({ success: false, message: 'Failed to update support ticket.' });
  }
}

router.post('/tickets/:id/resolve', hasPermission('customerSupport'), resolveTicketHandler);
router.patch('/tickets/:id', hasPermission('customerSupport'), resolveTicketHandler);

async function deleteTicketHandler(req, res) {
  await Contact.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Support ticket deleted.' });
}

router.delete('/messages/:id', hasPermission('customerSupport'), deleteTicketHandler);
router.delete('/tickets/:id', hasPermission('customerSupport'), deleteTicketHandler);

// Newsletter Subscribers + Broadcast Campaigns
router.get('/newsletter', hasPermission('contentManagement'), async (req, res) => {
  try {
    const [subscribers, campaigns] = await Promise.all([
      Newsletter.find({}).sort({ createdAt: -1 }).lean(),
      NewsletterCampaign.find({}).sort({ createdAt: -1 }).limit(25).lean()
    ]);
    res.json({
      success: true,
      subscribers,
      campaigns,
      emailConfigured: Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS)
    });
  } catch (err) {
    console.error('Admin newsletter list error:', err);
    res.status(500).json({ success: false, message: 'Failed to load newsletter data.' });
  }
});

router.post('/newsletter/subscribers', hasPermission('contentManagement'), async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    const existing = await Newsletter.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: 'This email is already subscribed.' });
    }
    const created = await Newsletter.create({ email });
    res.status(201).json({ success: true, message: 'Subscriber added.', subscriber: created });
  } catch (err) {
    console.error('Add subscriber error:', err);
    res.status(500).json({ success: false, message: 'Failed to add subscriber.' });
  }
});

router.delete('/newsletter/:id', hasPermission('contentManagement'), async (req, res) => {
  try {
    await Newsletter.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Subscriber removed from newsletter list.' });
  } catch (err) {
    console.error('Remove subscriber error:', err);
    res.status(500).json({ success: false, message: 'Failed to remove subscriber.' });
  }
});

router.post('/newsletter/send', hasPermission('contentManagement'), async (req, res) => {
  try {
    const subject = String(req.body.subject || '').trim();
    const body = String(req.body.body || '').trim();
    const recipientIds = Array.isArray(req.body.recipientIds) ? req.body.recipientIds : null;

    if (subject.length < 3) {
      return res.status(400).json({ success: false, message: 'Please enter a newsletter subject (at least 3 characters).' });
    }
    if (body.length < 10) {
      return res.status(400).json({ success: false, message: 'Please write a message body (at least 10 characters).' });
    }

    const query = recipientIds && recipientIds.length > 0 ? { _id: { $in: recipientIds } } : {};
    const subscribers = await Newsletter.find(query).lean();
    if (subscribers.length === 0) {
      return res.status(400).json({ success: false, message: 'No newsletter subscribers selected or available.' });
    }

    const emails = subscribers.map(s => s.email);
    const transporter = getMailTransporter();

    let deliveredCount = 0;
    let failedCount = 0;
    let deliveryMode = 'in-app';

    if (transporter) {
      const htmlContent = `
        <div style="background:#FAF7F0;padding:28px 16px;font-family:Georgia,serif;">
          <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E5D6B8;">
            <div style="background:#111111;padding:28px 24px;text-align:center;border-bottom:2px solid #C6A15B;">
              <p style="margin:0;color:#D4AF76;letter-spacing:5px;font-size:11px;text-transform:uppercase;">Maison Orynza</p>
              <h1 style="margin:10px 0 0;color:#FAF7F0;font-weight:400;font-size:24px;line-height:1.3;">${escapeHtml(subject)}</h1>
            </div>
            <div style="padding:28px 26px;font-family:sans-serif;font-size:14px;color:#24211D;line-height:1.75;">
              ${escapeHtml(body).replace(/\n/g, '<br/>')}
            </div>
            <div style="background:#F3EBDD;padding:18px 24px;text-align:center;font-family:sans-serif;font-size:11px;color:#665E52;border-top:1px solid #E5D6B8;">
              Orynza Fine Jewellery Marketplace · 100% BIS Hallmarked &amp; GIA Certified
            </div>
          </div>
        </div>
      `;

      const sendResults = await Promise.allSettled(
        emails.map(to =>
          transporter.sendMail({
            from: `"Orynza Private Circle" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            text: body,
            html: htmlContent
          })
        )
      );

      deliveredCount = sendResults.filter(r => r.status === 'fulfilled').length;
      failedCount = sendResults.length - deliveredCount;
      deliveryMode = deliveredCount > 0 ? (failedCount > 0 ? 'mixed' : 'smtp') : 'in-app';
    } else {
      deliveredCount = emails.length;
      deliveryMode = 'in-app';
    }

    // Also deliver in-app notifications to any registered users whose email is on the subscriber list
    const matchingUsers = await User.find({ email: { $in: emails } }).select('_id').lean();
    if (matchingUsers.length > 0) {
      Promise.all(
        matchingUsers.map(u =>
          createNotification({
            userId: u._id,
            title: `Orynza Newsletter: ${subject}`,
            message: body.slice(0, 240),
            type: 'system',
            link: '/jewellery'
          })
        )
      ).catch(() => {});
    }

    const campaign = await NewsletterCampaign.create({
      subject,
      body,
      recipientCount: emails.length,
      deliveredCount,
      failedCount,
      deliveryMode,
      sentBy: req.user._id,
      sentByName: req.user.name || 'Admin'
    });

    await recordAudit({
      req,
      action: 'Sent Newsletter Broadcast',
      module: 'newsletter',
      targetType: 'NewsletterCampaign',
      targetId: campaign._id,
      details: `"${subject}" → ${emails.length} subscribers (${deliveryMode})`
    });

    const summaryMsg =
      deliveryMode === 'smtp'
        ? `Newsletter "${subject}" emailed to ${deliveredCount} subscriber${deliveredCount === 1 ? '' : 's'}!`
        : deliveryMode === 'mixed'
        ? `Newsletter sent: ${deliveredCount} delivered via email, ${failedCount} failed (SMTP).`
        : `Newsletter "${subject}" recorded for ${emails.length} subscriber${emails.length === 1 ? '' : 's'} (configure EMAIL_USER & EMAIL_PASS in server/.env for external SMTP delivery).`;

    res.status(200).json({
      success: true,
      message: summaryMsg,
      campaign,
      deliveryMode
    });
  } catch (err) {
    console.error('Send newsletter error:', err);
    res.status(500).json({ success: false, message: 'Failed to send newsletter broadcast.' });
  }
});

module.exports = router;
