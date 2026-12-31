process.env.NODE_ENV = 'test';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const User = require('../model/user');
const Seller = require('../model/seller');
const Product = require('../model/product');
const Category = require('../model/category');
const AuditLog = require('../model/auditLog');
const Notification = require('../model/notification');
const { encryptSensitive, maskAccountNumber } = require('../utils/crypto');
const {
  isLoggedIn,
  requireSeller,
  requireApprovedSeller,
  isSuperAdmin,
  hasPermission
} = require('../middleware/auth');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
    removeHeader() {}
  };
  return res;
}

function runMiddleware(mw, req, res) {
  return new Promise(resolve => {
    let calledNext = false;
    const next = () => {
      calledNext = true;
      resolve({ calledNext, res });
    };
    Promise.resolve(mw(req, res, next)).then(() => {
      if (!calledNext) resolve({ calledNext, res });
    });
  });
}

describe('Orynza Security, RBAC & Luxury Jewellery Workflow Verification', () => {
  const ids = {
    superadmin: new mongoose.Types.ObjectId(),
    admin: new mongoose.Types.ObjectId(),
    subadmin: new mongoose.Types.ObjectId(),
    buyer: new mongoose.Types.ObjectId(),
    sellerApprovedUser: new mongoose.Types.ObjectId(),
    sellerPendingUser: new mongoose.Types.ObjectId(),
    sellerOtherUser: new mongoose.Types.ObjectId(),
    sellerApprovedDoc: new mongoose.Types.ObjectId(),
    sellerPendingDoc: new mongoose.Types.ObjectId(),
    sellerOtherDoc: new mongoose.Types.ObjectId(),
    category: new mongoose.Types.ObjectId()
  };

  const mockUsers = new Map();
  const mockSellers = new Map();

  beforeEach(() => {
    mockUsers.clear();
    mockSellers.clear();

    mockUsers.set(ids.superadmin.toString(), {
      _id: ids.superadmin,
      name: 'Super Admin',
      email: 'admin@nexushub.com',
      role: 'superadmin',
      permissions: [],
      isBlocked: false
    });
    mockUsers.set(ids.admin.toString(), {
      _id: ids.admin,
      name: 'Ops Admin',
      email: 'ops@orynza.com',
      role: 'admin',
      permissions: ['dashboardAccess', 'productManagement', 'productModeration', 'sellerManagement'],
      isBlocked: false
    });
    mockUsers.set(ids.subadmin.toString(), {
      _id: ids.subadmin,
      name: 'Mod Subadmin',
      email: 'mod@orynza.com',
      role: 'subadmin',
      permissions: ['productModeration'],
      isBlocked: false
    });
    mockUsers.set(ids.buyer.toString(), {
      _id: ids.buyer,
      name: 'Ananya Sharma',
      email: 'buyer@orynza.com',
      role: 'buyer',
      permissions: [],
      isBlocked: false
    });
    mockUsers.set(ids.sellerApprovedUser.toString(), {
      _id: ids.sellerApprovedUser,
      name: 'Aurelia Owner',
      email: 'atelier@orynza.com',
      role: 'seller',
      permissions: [],
      sellerProfile: ids.sellerApprovedDoc,
      isBlocked: false
    });
    mockUsers.set(ids.sellerPendingUser.toString(), {
      _id: ids.sellerPendingUser,
      name: 'New House Owner',
      email: 'pending@orynza.com',
      role: 'seller',
      permissions: [],
      sellerProfile: ids.sellerPendingDoc,
      isBlocked: false
    });
    mockUsers.set(ids.sellerOtherUser.toString(), {
      _id: ids.sellerOtherUser,
      name: 'Zaveri Owner',
      email: 'zaveri@orynza.com',
      role: 'seller',
      permissions: [],
      sellerProfile: ids.sellerOtherDoc,
      isBlocked: false
    });

    mockSellers.set(ids.sellerApprovedUser.toString(), {
      _id: ids.sellerApprovedDoc,
      user: ids.sellerApprovedUser,
      businessName: 'Aurelia Atelier',
      verificationStatus: 'Approved',
      commissionRate: 8
    });
    mockSellers.set(ids.sellerPendingUser.toString(), {
      _id: ids.sellerPendingDoc,
      user: ids.sellerPendingUser,
      businessName: 'Pending Jewels',
      verificationStatus: 'Pending',
      commissionRate: 8
    });
    mockSellers.set(ids.sellerOtherUser.toString(), {
      _id: ids.sellerOtherDoc,
      user: ids.sellerOtherUser,
      businessName: 'Maison Zaveri',
      verificationStatus: 'Approved',
      commissionRate: 8
    });

    User.findById = id => ({
      lean: async () => mockUsers.get(String(id)) || null
    });
    Seller.findOne = async ({ user }) => mockSellers.get(String(user)) || null;
    AuditLog.create = async doc => doc;
    Notification.create = async doc => doc;
  });

  it('1. Blocks unauthenticated requests with 401', async () => {
    const req = { session: {} };
    const { calledNext, res } = await runMiddleware(isLoggedIn, req, createMockRes());
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 401);
  });

  it('2. Strictly blocks Super Admin from creating products (403)', async () => {
    const req = { session: { user: { _id: ids.superadmin.toString() } } };
    const { calledNext, res } = await runMiddleware(requireApprovedSeller, req, createMockRes());
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 403);
    assert.match(res.body.message, /prohibited/i);
  });

  it('3. Strictly blocks Admin from creating products (403)', async () => {
    const req = { session: { user: { _id: ids.admin.toString() } } };
    const { calledNext, res } = await runMiddleware(requireApprovedSeller, req, createMockRes());
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 403);
  });

  it('4. Strictly blocks Sub-Admin from creating products (403)', async () => {
    const req = { session: { user: { _id: ids.subadmin.toString() } } };
    const { calledNext, res } = await runMiddleware(requireApprovedSeller, req, createMockRes());
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 403);
  });

  it('5. Strictly blocks Buyer from creating products (403)', async () => {
    const req = { session: { user: { _id: ids.buyer.toString() } } };
    const { calledNext, res } = await runMiddleware(requireApprovedSeller, req, createMockRes());
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 403);
  });

  it('6. Blocks Pending (unverified) Seller from listing products (403)', async () => {
    const req = { session: { user: { _id: ids.sellerPendingUser.toString() } } };
    const { calledNext, res } = await runMiddleware(requireApprovedSeller, req, createMockRes());
    assert.equal(calledNext, false);
    assert.equal(res.statusCode, 403);
    assert.match(res.body.message, /pending verification/i);
  });

  it('7. Allows Approved Seller to pass product creation authorization', async () => {
    const req = { session: { user: { _id: ids.sellerApprovedUser.toString() } } };
    const { calledNext, res } = await runMiddleware(requireApprovedSeller, req, createMockRes());
    assert.equal(calledNext, true);
    assert.equal(res.statusCode, 200);
    assert.equal(req.seller.businessName, 'Aurelia Atelier');
  });

  it('8. Enforces granular Sub-Admin permissions and blocks unauthorized modules', async () => {
    const reqAllow = { session: { user: { _id: ids.subadmin.toString() } } };
    const allowRes = await runMiddleware(hasPermission('productModeration'), reqAllow, createMockRes());
    assert.equal(allowRes.calledNext, true);

    const reqDeny = { session: { user: { _id: ids.subadmin.toString() } } };
    const denyRes = await runMiddleware(hasPermission('sellerManagement'), reqDeny, createMockRes());
    assert.equal(denyRes.calledNext, false);
    assert.equal(denyRes.res.statusCode, 403);
  });

  it('9. Prevents Admin & Sub-Admin from accessing Super Admin-only endpoints', async () => {
    for (const uid of [ids.admin, ids.subadmin, ids.sellerApprovedUser, ids.buyer]) {
      const req = { session: { user: { _id: uid.toString() } } };
      const { calledNext, res } = await runMiddleware(isSuperAdmin, req, createMockRes());
      assert.equal(calledNext, false);
      assert.equal(res.statusCode, 403);
    }

    const superReq = { session: { user: { _id: ids.superadmin.toString() } } };
    const superRes = await runMiddleware(isSuperAdmin, superReq, createMockRes());
    assert.equal(superRes.calledNext, true);
  });

  it('10. Protects seller bank account details via AES-256-GCM encryption and masking', () => {
    const plain = '50200048912345';
    const encrypted = encryptSensitive(plain);
    const masked = maskAccountNumber(plain);
    assert.notEqual(encrypted, plain);
    assert.equal(encrypted.split(':').length, 3);
    assert.equal(masked.endsWith('2345'), true);
    assert.equal(masked.includes('502000'), false);
  });

  it('11. Verifies Admin API POST /products allows Super Admin, permitted Admin, and permitted Sub-Admin, while blocking unpermitted Sub-Admin & Buyer', async () => {
    const adminApiRoutes = require('../routes/api/adminApiRoutes');
    const postProductsLayer = adminApiRoutes.stack.find(
      l => l.route && l.route.path === '/products' && l.route.methods.post
    );
    assert.ok(postProductsLayer, 'POST /products route must exist on adminApiRoutes');

    const permMiddleware = postProductsLayer.route.stack[0].handle;

    // Super Admin allowed
    const superRes = await runMiddleware(permMiddleware, { session: { user: { _id: ids.superadmin.toString() } } }, createMockRes());
    assert.equal(superRes.calledNext, true);

    // Admin with productManagement allowed
    const adminRes = await runMiddleware(permMiddleware, { session: { user: { _id: ids.admin.toString() } } }, createMockRes());
    assert.equal(adminRes.calledNext, true);

    // Sub-Admin without productManagement blocked (403)
    const subDeny = await runMiddleware(permMiddleware, { session: { user: { _id: ids.subadmin.toString() } } }, createMockRes());
    assert.equal(subDeny.calledNext, false);
    assert.equal(subDeny.res.statusCode, 403);

    // Sub-Admin granted productManagement allowed
    mockUsers.get(ids.subadmin.toString()).permissions.push('productManagement');
    const subAllow = await runMiddleware(permMiddleware, { session: { user: { _id: ids.subadmin.toString() } } }, createMockRes());
    assert.equal(subAllow.calledNext, true);

    // Buyer blocked (403)
    const buyerDeny = await runMiddleware(permMiddleware, { session: { user: { _id: ids.buyer.toString() } } }, createMockRes());
    assert.equal(buyerDeny.calledNext, false);
    assert.equal(buyerDeny.res.statusCode, 403);
  });

  it('12. Verifies Product schema defaults approvalStatus to Pending', () => {
    const p = new Product({
      name: '22K Royal Gold Ring',
      price: 65000,
      stock: 4,
      createdBy: ids.sellerApprovedUser,
      seller: ids.sellerApprovedDoc,
      category: ids.category,
      metalType: 'Gold',
      purity: '22K'
    });
    assert.equal(p.approvalStatus, 'Pending');
    assert.equal(p.metalType, 'Gold');
    assert.equal(p.purity, '22K');
  });

  it('13. Verifies Express server app loads all routes cleanly without errors', () => {
    const app = require('../server');
    assert.equal(typeof app, 'function');
  });
});
