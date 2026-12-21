const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const User = require('../../model/user');
const Seller = require('../../model/seller');
const Cart = require('../../model/Cart');
const Order = require('../../model/order');
const Notification = require('../../model/notification');
const { isLoggedIn, normalizeRole } = require('../../middleware/auth');
const { encryptSensitive, maskAccountNumber, slugify } = require('../../utils/crypto');
const { recordAudit } = require('../../utils/audit');
const upload = require('../../middleware/upload');
const {
  userLogin,
  userLogout,
  handleForgotPassword,
  handleVerifyOtp,
  handleResetPassword,
  sendRegisterOtp,
  resendRegisterOtp,
  verifyRegisterOtp,
  resendForgotPasswordOtp,
  showPurchaseHistory,
  showOwnItems,
  handleEditProfile
} = require('../../controller/userController');

function formatAuthUser(user, sellerDoc = null) {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: normalizeRole(user.role),
    permissions: user.permissions || [],
    wishlist: (user.wishlist || []).map(id => id.toString()),
    addresses: user.addresses || [],
    sellerProfile: sellerDoc
      ? {
          _id: sellerDoc._id.toString(),
          businessName: sellerDoc.businessName,
          slug: sellerDoc.slug,
          verificationStatus: sellerDoc.verificationStatus,
          commissionRate: sellerDoc.commissionRate
        }
      : null,
    createdAt: user.createdAt
  };
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    if (!req.session || typeof req.session.save !== 'function') return resolve();
    req.session.save(err => (err ? reject(err) : resolve()));
  });
}

// Direct Buyer Registration (clean JSON onboarding)
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    if (!name || name.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Full name must be at least 2 characters.' });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!phone || !/^[0-9]{10}$/.test(String(phone).trim())) {
      return res.status(400).json({ success: false, message: 'Phone number must be 10 digits.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const created = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      password: hashedPassword,
      role: 'buyer'
    });

    const formatted = formatAuthUser(created);
    req.session.user = formatted;
    await saveSession(req);

    res.status(201).json({
      success: true,
      message: 'Welcome to Orynza! Your account has been created.',
      user: formatted,
      cartCount: 0
    });
  } catch (err) {
    console.error('Buyer register error:', err);
    res.status(500).json({ success: false, message: 'Registration failed. Please try again.' });
  }
});

// Seller Registration (dedicated luxury jewellery house onboarding)
router.post(
  '/register-seller',
  (req, res, next) => {
    upload.array('documents', 3)(req, res, err => {
      if (err) return res.status(400).json({ success: false, message: err.message });
      next();
    });
  },
  async (req, res) => {
    try {
      const {
        name,
        email,
        phone,
        password,
        businessName,
        tagline,
        description,
        addressLine1,
        city,
        state,
        pincode,
        gstNumber,
        panNumber,
        accountHolderName,
        bankName,
        accountNumber,
        ifscCode,
        hallmarkLicenseNo,
        yearsInBusiness,
        jewellerySpecialties
      } = req.body;

      if (!name || !email || !phone || !password || !businessName || !addressLine1 || !city || !state || !pincode) {
        return res.status(400).json({
          success: false,
          message: 'Please complete all required personal, business, and address fields.'
        });
      }
      if (!/^[0-9]{10}$/.test(String(phone).trim())) {
        return res.status(400).json({ success: false, message: 'Phone number must be 10 digits.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Email is already registered.' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        phone: String(phone).trim(),
        password: hashedPassword,
        role: 'seller'
      });

      const baseSlug = slugify(businessName) || `house-${Date.now()}`;
      const existingSlug = await Seller.findOne({ slug: baseSlug });
      const uniqueSlug = existingSlug ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : baseSlug;

      let specialties = ['Gold Jewellery', 'Diamond Jewellery'];
      if (Array.isArray(jewellerySpecialties)) {
        specialties = jewellerySpecialties;
      } else if (typeof jewellerySpecialties === 'string' && jewellerySpecialties.trim()) {
        specialties = jewellerySpecialties.split(',').map(s => s.trim()).filter(Boolean);
      }

      const docs = (req.files || []).map(f => ({
        label: f.originalname,
        url: `/uploads/${f.filename}`
      }));

      const seller = await Seller.create({
        user: user._id,
        businessName: businessName.trim(),
        slug: uniqueSlug,
        tagline: tagline?.trim() || 'Fine Handcrafted Jewellery House',
        description: description?.trim() || '',
        businessEmail: normalizedEmail,
        businessPhone: String(phone).trim(),
        businessAddress: {
          line1: addressLine1.trim(),
          city: city.trim(),
          state: state.trim(),
          pincode: String(pincode).trim()
        },
        gstNumber: gstNumber?.trim().toUpperCase() || '',
        panNumber: panNumber?.trim().toUpperCase() || '',
        bankDetails: {
          accountHolderName: accountHolderName?.trim() || businessName.trim(),
          bankName: bankName?.trim() || '',
          accountNumberEncrypted: encryptSensitive(accountNumber || ''),
          accountNumberMasked: maskAccountNumber(accountNumber || ''),
          ifscCode: ifscCode?.trim().toUpperCase() || ''
        },
        verificationDocuments: docs,
        jewellerySpecialties: specialties,
        yearsInBusiness: Number(yearsInBusiness) || 1,
        hallmarkLicenseNo: hallmarkLicenseNo?.trim() || '',
        verificationStatus: 'Pending'
      });

      user.sellerProfile = seller._id;
      await user.save();

      const formatted = formatAuthUser(user, seller);
      req.session.user = formatted;
      await saveSession(req);

      await recordAudit({
        req,
        actor: formatted,
        action: 'Seller Application Submitted',
        module: 'sellers',
        targetType: 'Seller',
        targetId: seller._id,
        details: seller.businessName
      });

      res.status(201).json({
        success: true,
        message: 'Seller application submitted! Your jewellery house is pending verification.',
        user: formatted,
        seller
      });
    } catch (err) {
      console.error('Seller register error:', err);
      res.status(500).json({ success: false, message: 'Failed to submit seller application.' });
    }
  }
);

// Enhanced /me returning full role, sellerProfile, wishlist, addresses, cartCount, notifications
router.get('/me', async (req, res) => {
  try {
    if (!req.session || !req.session.user || !req.session.user._id) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    const freshUser = await User.findById(req.session.user._id).lean();
    if (!freshUser || freshUser.isBlocked) {
      req.session.destroy(() => {});
      return res.status(401).json({ success: false, message: 'Session invalid or account suspended' });
    }

    let sellerDoc = null;
    if (freshUser.role === 'seller' || freshUser.sellerProfile) {
      sellerDoc = await Seller.findOne({ user: freshUser._id }).lean();
    }

    const [cart, unreadNotifications] = await Promise.all([
      Cart.findOne({ userId: freshUser._id }),
      Notification.countDocuments({ user: freshUser._id, isRead: false })
    ]);
    const cartCount = cart ? cart.items.reduce((acc, i) => acc + (i.quantity || 0), 0) : 0;

    const formatted = formatAuthUser(freshUser, sellerDoc);
    req.session.user = formatted;

    return res.json({
      success: true,
      user: formatted,
      cartCount,
      unreadNotifications
    });
  } catch (err) {
    console.error('/me error:', err);
    return res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
});

// Login (parallelized queries + lean lookup for fast redirect)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).lean();
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: `Your account has been suspended. Reason: ${user.blockReason || 'Policy violation'}`
      });
    }

    const needsSeller = user.role === 'seller' || Boolean(user.sellerProfile);
    const [sellerDoc, cart] = await Promise.all([
      needsSeller ? Seller.findOne({ user: user._id }).lean() : Promise.resolve(null),
      Cart.findOne({ userId: user._id }).select('items.quantity').lean()
    ]);

    const formatted = formatAuthUser(user, sellerDoc);
    req.session.user = formatted;
    await saveSession(req);

    const cartCount = cart ? (cart.items || []).reduce((acc, i) => acc + (i.quantity || 0), 0) : 0;

    res.json({ success: true, user: formatted, cartCount });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
});

// Wishlist
router.get('/wishlist', isLoggedIn, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'wishlist',
      populate: [
        { path: 'category', select: 'name slug' },
        { path: 'seller', select: 'businessName slug verificationStatus' }
      ]
    });
    const items = (user?.wishlist || []).filter(Boolean);
    res.json({ success: true, wishlist: items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load wishlist' });
  }
});

router.post('/wishlist/toggle', isLoggedIn, async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) return res.status(400).json({ success: false, message: 'productId is required' });

    const user = await User.findById(req.user._id);
    const exists = user.wishlist.some(id => id.toString() === productId);
    if (exists) {
      user.wishlist = user.wishlist.filter(id => id.toString() !== productId);
    } else {
      user.wishlist.push(productId);
    }
    await user.save();

    res.json({
      success: true,
      wishlisted: !exists,
      wishlist: user.wishlist.map(id => id.toString()),
      message: !exists ? 'Saved to your wishlist' : 'Removed from wishlist'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update wishlist' });
  }
});

// Addresses
router.get('/addresses', isLoggedIn, async (req, res) => {
  const user = await User.findById(req.user._id).select('addresses');
  res.json({ success: true, addresses: user?.addresses || [] });
});

router.post('/addresses', isLoggedIn, async (req, res) => {
  try {
    const { label, fullName, phone, line1, line2, city, state, pincode, isDefault } = req.body;
    if (!fullName || !phone || !line1 || !city || !state || !pincode) {
      return res.status(400).json({ success: false, message: 'All address fields are required.' });
    }
    const user = await User.findById(req.user._id);
    if (isDefault) {
      user.addresses.forEach(a => { a.isDefault = false; });
    }
    user.addresses.push({
      label: label || 'Home',
      fullName: fullName.trim(),
      phone: String(phone).trim(),
      line1: line1.trim(),
      line2: line2?.trim() || '',
      city: city.trim(),
      state: state.trim(),
      pincode: String(pincode).trim(),
      isDefault: Boolean(isDefault || user.addresses.length === 0)
    });
    await user.save();
    res.status(201).json({ success: true, message: 'Address saved', addresses: user.addresses });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to save address' });
  }
});

router.delete('/addresses/:addressId', isLoggedIn, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    user.addresses = user.addresses.filter(a => a._id.toString() !== req.params.addressId);
    await user.save();
    res.json({ success: true, message: 'Address deleted', addresses: user.addresses });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to delete address' });
  }
});

// Notifications
router.get('/notifications', isLoggedIn, async (req, res) => {
  const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30);
  res.json({ success: true, notifications });
});

router.post('/notifications/read-all', isLoggedIn, async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  res.json({ success: true });
});

// Existing OTP, Logout, Profile & Purchase History routes preserved
router.get('/logout', userLogout);
router.post('/logout', userLogout);
router.post('/forgot-password', handleForgotPassword);
router.post('/verify-otp', handleVerifyOtp);
router.post('/reset-password', handleResetPassword);
router.post('/send-register-otp', sendRegisterOtp);
router.post('/resend-register-otp', resendRegisterOtp);
router.post('/verify-register-otp', verifyRegisterOtp);
router.post('/resend-forgot-otp', resendForgotPasswordOtp);
router.put('/profile', isLoggedIn, handleEditProfile);
router.get('/purchase-history', isLoggedIn, async (req, res) => {
  try {
    const history = await Order.find({ buyer: req.user._id })
      .populate('seller', 'name email')
      .populate('sellerProfile', 'businessName slug')
      .populate('product', 'name images metalType purity ratings')
      .sort({ createdAt: -1 });
    res.json({ success: true, history });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load orders' });
  }
});
router.get('/own-items', isLoggedIn, showOwnItems);

module.exports = router;
