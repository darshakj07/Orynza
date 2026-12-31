const User = require('../model/user');
const Seller = require('../model/seller');

const ALL_PERMISSIONS = [
  'dashboardAccess',
  'productManagement',
  'productModeration',
  'sellerManagement',
  'orderManagement',
  'customerSupport',
  'refundManagement',
  'reportsAnalytics',
  'contentManagement',
  'categoryManagement',
  'userManagement',
  'payoutManagement'
];

// Normalize legacy 'user' role to 'buyer'
function normalizeRole(role) {
  if (role === 'user') return 'buyer';
  return role || 'buyer';
}

function isStaffRole(role) {
  return role === 'superadmin' || role === 'admin' || role === 'subadmin';
}

// Short-lived in-memory user auth cache (avoids redundant Atlas round-trips on rapid API bursts)
const userCache = new Map();
const USER_CACHE_TTL_MS = 15_000;

function invalidateUserCache(userId) {
  if (userId) userCache.delete(String(userId));
}

async function loadFreshUser(req) {
  if (!req.session || !req.session.user || !req.session.user._id) {
    return null;
  }
  const uid = String(req.session.user._id);
  const useCache = process.env.NODE_ENV !== 'test';

  if (useCache) {
    const cached = userCache.get(uid);
    if (cached && Date.now() - cached.at < USER_CACHE_TTL_MS) {
      if (cached.blocked) return null;
      req.session.user = cached.user;
      return cached.user;
    }
  }

  const fresh = await User.findById(uid).lean();
  if (!fresh || fresh.isBlocked) {
    if (useCache) userCache.set(uid, { at: Date.now(), blocked: true, user: null });
    return null;
  }

  const normalizedRole = normalizeRole(fresh.role);
  const sessionUser = {
    _id: fresh._id.toString(),
    name: fresh.name,
    email: fresh.email,
    phone: fresh.phone || '',
    role: normalizedRole,
    permissions: fresh.permissions || [],
    sellerProfile: fresh.sellerProfile ? fresh.sellerProfile.toString() : null
  };
  if (useCache) userCache.set(uid, { at: Date.now(), blocked: false, user: sessionUser });
  req.session.user = sessionUser;
  return sessionUser;
}

async function isLoggedIn(req, res, next) {
  try {
    const user = await loadFreshUser(req);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    req.user = user;
    return next();
  } catch (err) {
    console.error('Auth error:', err);
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
}

const isAuth = isLoggedIn;

// STRICT BUSINESS RULE: ONLY authenticated sellers can create/list/manage marketplace products.
// Superadmin, Admin, Sub-Admin, and Buyers are explicitly blocked at the API layer.
async function requireSeller(req, res, next) {
  try {
    const user = await loadFreshUser(req);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (isStaffRole(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Platform administrators and sub-admins are strictly prohibited from creating or listing marketplace products.'
      });
    }
    if (user.role !== 'seller') {
      return res.status(403).json({
        success: false,
        message: 'Only registered jewellery sellers can create or manage product listings.'
      });
    }

    const seller = await Seller.findOne({ user: user._id });
    if (!seller) {
      return res.status(403).json({
        success: false,
        message: 'Seller business profile not found. Please complete seller onboarding.'
      });
    }
    if (seller.verificationStatus === 'Suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your seller account is currently suspended. Contact platform support.'
      });
    }
    if (seller.verificationStatus === 'Rejected') {
      return res.status(403).json({
        success: false,
        message: 'Your seller application was rejected. Please update your verification details.'
      });
    }

    req.user = user;
    req.seller = seller;
    return next();
  } catch (err) {
    console.error('Seller auth error:', err);
    return res.status(500).json({ success: false, message: 'Authorization check failed' });
  }
}

async function requireApprovedSeller(req, res, next) {
  return requireSeller(req, res, () => {
    if (req.seller.verificationStatus !== 'Approved') {
      return res.status(403).json({
        success: false,
        message: 'Your seller house is pending verification. You can list jewellery once approved.'
      });
    }
    return next();
  });
}

async function isSuperAdmin(req, res, next) {
  try {
    const user = await loadFreshUser(req);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Super Admin authority required' });
    }
    req.user = user;
    return next();
  } catch (err) {
    console.error(err);
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
}

async function isAnyStaff(req, res, next) {
  try {
    const user = await loadFreshUser(req);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (!isStaffRole(user.role)) {
      return res.status(403).json({ success: false, message: 'Administrative access required' });
    }
    req.user = user;
    return next();
  } catch (err) {
    console.error(err);
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
}

function hasPermission(permission) {
  return async (req, res, next) => {
    try {
      const user = await loadFreshUser(req);
      if (!user) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }
      if (user.role === 'superadmin') {
        req.user = user;
        return next();
      }
      if (user.role === 'admin' || user.role === 'subadmin') {
        if (Array.isArray(user.permissions) && user.permissions.includes(permission)) {
          req.user = user;
          return next();
        }
      }
      return res.status(403).json({
        success: false,
        message: `Access denied. Missing required permission: ${permission}`
      });
    } catch (err) {
      console.error('Permission check error:', err);
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
  };
}

function hasAnyPermission(permissions = []) {
  return async (req, res, next) => {
    try {
      const user = await loadFreshUser(req);
      if (!user) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }
      if (user.role === 'superadmin') {
        req.user = user;
        return next();
      }
      if (user.role === 'admin' || user.role === 'subadmin') {
        const userPerms = Array.isArray(user.permissions) ? user.permissions : [];
        if (permissions.some(p => userPerms.includes(p))) {
          req.user = user;
          return next();
        }
      }
      return res.status(403).json({
        success: false,
        message: `Access denied. Missing required permission: ${permissions.join(' or ')}`
      });
    } catch (err) {
      console.error('Permission check error:', err);
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
  };
}

// Backward-compatible aliases
const isAdmin = isSuperAdmin;
const isAnyAdmin = isAnyStaff;

module.exports = {
  ALL_PERMISSIONS,
  normalizeRole,
  isStaffRole,
  invalidateUserCache,
  isLoggedIn,
  isAuth,
  requireSeller,
  requireApprovedSeller,
  isSuperAdmin,
  isAnyStaff,
  hasPermission,
  hasAnyPermission,
  isAdmin,
  isAnyAdmin
};
