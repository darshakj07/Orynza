const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Product = require('../../model/product');
const Category = require('../../model/category');
const Seller = require('../../model/seller');
const Order = require('../../model/order');
const PlatformSetting = require('../../model/platformSetting');
const productSchema = require('../../validations/productValidation');
const upload = require('../../middleware/upload');
const {
  isLoggedIn,
  requireSeller,
  requireApprovedSeller,
  isStaffRole
} = require('../../middleware/auth');
const { slugify } = require('../../utils/crypto');
const { recordAudit } = require('../../utils/audit');

function handleUpload(req, res, next) {
  upload.array('images', 6)(req, res, err => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    next();
  });
}

function attachStats(doc, currentUserId = null) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const ratings = obj.ratings || [];
  const ratingCount = ratings.length;
  const avgRating =
    ratingCount > 0
      ? Number((ratings.reduce((sum, r) => sum + (r.rating || 0), 0) / ratingCount).toFixed(1))
      : 0;
  const creatorId = obj.createdBy?._id ? obj.createdBy._id.toString() : obj.createdBy?.toString();
  obj.avgRating = avgRating;
  obj.ratingCount = ratingCount;
  obj.isOwner = Boolean(currentUserId && creatorId && creatorId === currentUserId.toString());
  return obj;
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

// Lightweight in-memory TTL cache for public read-heavy endpoints (sub-2ms responses)
const publicCache = new Map();
function getCached(key, ttlMs = 30_000) {
  const entry = publicCache.get(key);
  if (entry && Date.now() - entry.at < ttlMs) return entry.value;
  return null;
}
function setCached(key, value) {
  publicCache.set(key, { at: Date.now(), value });
}

// Public Platform Settings (announcement bar, active campaigns)
router.get('/settings', async (req, res) => {
  try {
    const cached = getCached('settings', 60_000);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      return res.json(cached);
    }
    const settings = await PlatformSetting.findOne({ key: 'global' }).lean();
    const payload = {
      success: true,
      settings: settings || {
        brandName: 'Orynza',
        announcementText: 'Complimentary Insured Vault Delivery Across India · 100% BIS Hallmarked & GIA Certified',
        defaultCommissionRate: 8,
        freeShippingThreshold: 15000,
        campaigns: []
      }
    };
    setCached('settings', payload);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load platform settings' });
  }
});

// Active Luxury Jewellery Categories
router.get('/categories', async (req, res) => {
  try {
    const cached = getCached('categories', 30_000);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      return res.json(cached);
    }
    const [categories, counts] = await Promise.all([
      Category.find({ isActive: { $ne: false } }).sort({ displayOrder: 1, name: 1 }).lean(),
      Product.aggregate([
        { $match: { approvalStatus: 'Approved', stock: { $gt: 0 } } },
        { $group: { _id: '$category', count: { $sum: 1 } } }
      ])
    ]);
    const map = new Map(counts.map(c => [String(c._id), c.count]));
    const enriched = categories.map(c => ({ ...c, productCount: map.get(String(c._id)) || 0 }));
    const payload = { success: true, categories: enriched };
    setCached('categories', payload);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load categories' });
  }
});

// Approved Jewellery Houses (Sellers)
router.get('/houses', async (req, res) => {
  try {
    const cached = getCached('houses', 30_000);
    if (cached) {
      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      return res.json(cached);
    }
    const [sellers, counts] = await Promise.all([
      Seller.find({ verificationStatus: 'Approved' })
        .select('businessName slug tagline description businessAddress hallmarkLicenseNo yearsInBusiness jewellerySpecialties logo banner isFeaturedHouse verifiedAt')
        .sort({ isFeaturedHouse: -1, createdAt: 1 })
        .lean(),
      Product.aggregate([
        { $match: { approvalStatus: 'Approved', stock: { $gt: 0 } } },
        { $group: { _id: '$seller', count: { $sum: 1 } } }
      ])
    ]);
    const map = new Map(counts.map(c => [String(c._id), c.count]));
    const houses = sellers.map(s => ({ ...s, productCount: map.get(String(s._id)) || 0 }));
    const payload = { success: true, houses };
    setCached('houses', payload);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load jewellery houses' });
  }
});

// Public Luxury Jewellery Marketplace Listing (ONLY Approved + in-stock products)
router.get('/marketplace', async (req, res) => {
  try {
    const {
      q,
      cat,
      metalType,
      purity,
      seller,
      min,
      max,
      featured,
      bestseller,
      sort = 'newest',
      page = 1,
      limit = 24
    } = req.query;

    const query = {
      approvalStatus: 'Approved',
      stock: { $gt: 0 }
    };

    const categories = await Category.find({ isActive: { $ne: false } })
      .sort({ displayOrder: 1, name: 1 })
      .lean();

    const sellers = await Seller.find({ verificationStatus: 'Approved' })
      .select('businessName slug')
      .sort({ businessName: 1 })
      .lean();

    if (cat) {
      if (mongoose.Types.ObjectId.isValid(cat)) {
        query.category = cat;
      } else {
        const matchedCat = categories.find(
          c => c.slug === String(cat).toLowerCase() || c.name.toLowerCase() === String(cat).toLowerCase()
        );
        if (matchedCat) query.category = matchedCat._id;
      }
    }

    if (metalType) {
      query.metalType = metalType;
    }

    if (purity) {
      query.purity = purity;
    }

    if (seller) {
      if (mongoose.Types.ObjectId.isValid(seller)) {
        query.seller = seller;
      } else {
        const matchedSeller = sellers.find(s => s.slug === String(seller).toLowerCase());
        if (matchedSeller) query.seller = matchedSeller._id;
      }
    }

    if (featured === 'true') query.isFeatured = true;
    if (bestseller === 'true') query.isBestseller = true;

    if (q && String(q).trim()) {
      const regex = { $regex: String(q).trim(), $options: 'i' };
      query.$or = [
        { name: regex },
        { description: regex },
        { metalType: regex },
        { purity: regex },
        { 'specifications.gemstoneType': regex },
        { 'specifications.occasion': regex }
      ];
    }

    if (min || max) {
      query.price = {};
      if (min) query.price.$gte = Number(min);
      if (max) query.price.$lte = Number(max);
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'price_asc') sortObj = { price: 1 };
    else if (sort === 'price_desc') sortObj = { price: -1 };
    else if (sort === 'popularity' || sort === 'bestsellers') sortObj = { salesCount: -1, createdAt: -1 };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(48, Math.max(1, parseInt(limit, 10) || 24));
    const skip = (pageNum - 1) * limitNum;

    const [total, rawProducts] = await Promise.all([
      Product.countDocuments(query),
      Product.find(query)
        .populate('createdBy', 'name')
        .populate('seller', 'businessName slug verificationStatus hallmarkLicenseNo')
        .populate('category', 'name slug')
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum)
    ]);

    const currentUserId = req.session?.user?._id || null;
    let products = rawProducts.map(p => attachStats(p, currentUserId));

    if (sort === 'rating') {
      products.sort((a, b) => b.avgRating - a.avgRating || b.ratingCount - a.ratingCount);
    }

    res.json({
      success: true,
      products,
      categories,
      sellers,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (err) {
    console.error('Marketplace query error:', err);
    res.status(500).json({ success: false, message: 'Failed to load jewellery catalog' });
  }
});

// Seller's own products shortcut (STRICTLY Seller-only)
router.get('/my-products', requireSeller, async (req, res) => {
  try {
    const products = await Product.find({ createdBy: req.user._id })
      .populate('category', 'name slug')
      .populate('seller', 'businessName slug')
      .sort({ createdAt: -1 });
    res.json({
      success: true,
      products: products.map(p => attachStats(p, req.user._id))
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load seller products' });
  }
});

// Single Product Details (by ID or slug)
router.get('/:id', async (req, res) => {
  try {
    const param = req.params.id;
    const filter = mongoose.Types.ObjectId.isValid(param) ? { _id: param } : { slug: param };

    const product = await Product.findOne(filter)
      .populate('createdBy', 'name email role')
      .populate('seller', 'businessName slug tagline businessAddress hallmarkLicenseNo yearsInBusiness verificationStatus')
      .populate('category', 'name slug description')
      .populate('ratings.userId', 'name');

    if (!product) {
      return res.status(404).json({ success: false, message: 'Jewellery piece not found' });
    }

    const sessionUser = req.session?.user || null;
    const isOwner =
      sessionUser &&
      product.createdBy &&
      product.createdBy._id.toString() === sessionUser._id.toString();
    const isStaff = sessionUser && isStaffRole(sessionUser.role);

    if (product.approvalStatus !== 'Approved' && !isOwner && !isStaff) {
      return res.status(404).json({ success: false, message: 'This jewellery piece is not currently available.' });
    }

    // Increment views asynchronously
    Product.updateOne({ _id: product._id }, { $inc: { viewsCount: 1 } }).catch(() => {});

    const enriched = attachStats(product, sessionUser?._id || null);

    let canRate = false;
    let userRating = null;
    if (sessionUser) {
      const purchased = await Order.findOne({
        buyer: sessionUser._id,
        product: product._id,
        $or: [{ paymentStatus: 'Completed' }, { status: 'Delivered' }]
      });
      canRate = Boolean(purchased);
      userRating =
        (product.ratings || []).find(
          r => (r.userId?._id || r.userId)?.toString() === sessionUser._id.toString()
        ) || null;
    }

    const relatedRaw = await Product.find({
      _id: { $ne: product._id },
      category: product.category?._id || product.category,
      approvalStatus: 'Approved',
      stock: { $gt: 0 }
    })
      .populate('seller', 'businessName slug')
      .populate('category', 'name slug')
      .limit(4);

    res.json({
      success: true,
      product: enriched,
      canRate,
      userRating,
      relatedProducts: relatedRaw.map(r => attachStats(r, sessionUser?._id || null))
    });
  } catch (err) {
    console.error('Product detail error:', err);
    res.status(500).json({ success: false, message: 'Failed to load jewellery details' });
  }
});

// CREATE PRODUCT — STRICTLY APPROVED SELLERS ONLY.
// Super Admin, Admin, Sub-Admin, and Buyers are blocked with HTTP 403 at backend middleware.
router.post('/', requireApprovedSeller, handleUpload, async (req, res) => {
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
    let fallbackImages = [];
    if (uploadedImages.length === 0 && req.body.imageUrls) {
      fallbackImages = Array.isArray(req.body.imageUrls)
        ? req.body.imageUrls
        : String(req.body.imageUrls).split(',').map(s => s.trim()).filter(Boolean);
    }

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
      images: uploadedImages.length > 0 ? uploadedImages : fallbackImages,
      // OWNERSHIP & WORKFLOW LOCKED BY SERVER:
      createdBy: req.user._id,
      seller: req.seller._id,
      approvalStatus: 'Pending',
      isFeatured: false,
      isBestseller: false
    });

    await recordAudit({
      req,
      action: 'Product Submitted for Approval',
      module: 'products',
      targetType: 'Product',
      targetId: created._id,
      details: `${created.name} (${req.seller.businessName})`
    });

    const populated = await Product.findById(created._id)
      .populate('category', 'name slug')
      .populate('seller', 'businessName slug');

    res.status(201).json({
      success: true,
      message: 'Jewellery listing submitted! It is now pending moderation approval.',
      product: populated
    });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ success: false, message: 'Failed to create jewellery listing.' });
  }
});

// UPDATE PRODUCT — STRICTLY OWNING SELLER ONLY (cannot change ownership or self-approve!)
router.put('/:id', requireSeller, handleUpload, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    if (product.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only edit jewellery listings owned by your store.'
      });
    }

    // Explicitly strip ownership & moderation fields so seller cannot tamper
    const specs = req.body.specifications ? parseSpecifications(req.body.specifications) : product.specifications;
    const updateData = {
      name: req.body.name !== undefined ? String(req.body.name).trim() : product.name,
      price: req.body.price !== undefined ? Number(req.body.price) : product.price,
      compareAtPrice: req.body.compareAtPrice !== undefined ? Number(req.body.compareAtPrice) : product.compareAtPrice,
      description: req.body.description !== undefined ? req.body.description : product.description,
      stock: req.body.stock !== undefined ? parseInt(req.body.stock, 10) : product.stock,
      category: req.body.category || product.category,
      metalType: req.body.metalType || product.metalType,
      purity: req.body.purity || product.purity,
      metalWeightGrams: req.body.metalWeightGrams !== undefined ? Number(req.body.metalWeightGrams) : product.metalWeightGrams,
      specifications: specs
    };

    if (req.files && req.files.length > 0) {
      updateData.images = req.files.map(f => `/uploads/${f.filename}`);
    }

    // If a rejected listing is edited, resubmit to Pending moderation
    if (product.approvalStatus === 'Rejected') {
      updateData.approvalStatus = 'Pending';
      updateData.moderationNote = '';
    }

    const updated = await Product.findByIdAndUpdate(product._id, updateData, { returnDocument: 'after' })
      .populate('category', 'name slug')
      .populate('seller', 'businessName slug');

    res.json({
      success: true,
      message: 'Jewellery listing updated successfully.',
      product: updated
    });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ success: false, message: 'Failed to update listing.' });
  }
});

// DELETE PRODUCT — STRICTLY OWNING SELLER ONLY
router.delete('/:id', requireSeller, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    if (product.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only delete your own jewellery listings.'
      });
    }

    await Product.findByIdAndDelete(product._id);
    await recordAudit({
      req,
      action: 'Seller Deleted Listing',
      module: 'products',
      targetType: 'Product',
      targetId: product._id,
      details: product.name
    });

    res.json({ success: true, message: 'Jewellery listing deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to delete listing.' });
  }
});

// Verified Buyer Review
router.post('/:id/rate', isLoggedIn, async (req, res) => {
  try {
    const { rating, review } = req.body;
    const numRating = Number(rating);
    if (!numRating || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5.' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const hasPurchased = await Order.findOne({
      buyer: req.user._id,
      product: product._id,
      $or: [{ paymentStatus: 'Completed' }, { status: 'Delivered' }]
    });
    if (!hasPurchased) {
      return res.status(403).json({
        success: false,
        message: 'Only verified purchasers can review this piece.'
      });
    }

    const idx = product.ratings.findIndex(r => r.userId.toString() === req.user._id.toString());
    if (idx !== -1) {
      product.ratings[idx].rating = numRating;
      product.ratings[idx].review = review || '';
      product.ratings[idx].createdAt = new Date();
    } else {
      product.ratings.push({ userId: req.user._id, rating: numRating, review: review || '' });
    }

    await product.save();
    res.json({ success: true, message: 'Thank you for sharing your review.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to submit review.' });
  }
});

module.exports = router;
