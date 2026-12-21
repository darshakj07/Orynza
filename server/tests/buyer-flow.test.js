process.env.NODE_ENV = 'test';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const Cart = require('../model/Cart');
const Product = require('../model/product');
const Contact = require('../model/contact');
const cartController = require('../controller/cartController');
const aiRouter = require('../routes/api/aiRoutes');
const contactRouter = require('../routes/api/contactRoutes');
const adminApiRouter = require('../routes/api/adminApiRoutes');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

describe('Buyer Cart Sync, Clear & AI Concierge Verification', () => {
  it('1. syncCart merges valid guest items and caps quantity to vault stock', async () => {
    const buyerId = new mongoose.Types.ObjectId();
    const sellerId = new mongoose.Types.ObjectId();
    const productId = new mongoose.Types.ObjectId();

    const fakeCart = {
      userId: buyerId,
      items: [{ productId, quantity: 1 }],
      saved: false,
      async save() {
        this.saved = true;
      }
    };

    const origCartFindOne = Cart.findOne;
    const origProdFindById = Product.findById;

    try {
      Cart.findOne = async () => fakeCart;
      Product.findById = async () => ({
        _id: productId,
        approvalStatus: 'Approved',
        stock: 3,
        createdBy: sellerId
      });

      const req = {
        session: { user: { _id: buyerId.toString() } },
        body: { items: [{ productId: productId.toString(), quantity: 5 }] }
      };
      const res = createMockRes();
      await cartController.syncCart(req, res);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.cartCount, 3);
      assert.equal(res.body.mergedCount, 1);
      assert.equal(fakeCart.saved, true);
    } finally {
      Cart.findOne = origCartFindOne;
      Product.findById = origProdFindById;
    }
  });

  it('2. clearCart empties buyer cart and returns cartCount 0', async () => {
    const buyerId = new mongoose.Types.ObjectId();
    let updatedFilter = null;
    let updatedSet = null;

    const origFindOneAndUpdate = Cart.findOneAndUpdate;
    try {
      Cart.findOneAndUpdate = async (filter, update) => {
        updatedFilter = filter;
        updatedSet = update;
        return { userId: buyerId, items: [] };
      };

      const req = { session: { user: { _id: buyerId.toString() } } };
      const res = createMockRes();
      await cartController.clearCart(req, res);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.cartCount, 0);
      assert.equal(updatedFilter.userId, buyerId.toString());
      assert.deepEqual(updatedSet, { $set: { items: [] } });
    } finally {
      Cart.findOneAndUpdate = origFindOneAndUpdate;
    }
  });

  it('3. AI Concierge returns Orynza-branded guidance when GROQ_API_KEY is unset', async () => {
    const origKey = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;

    try {
      const chatLayer = aiRouter.stack.find(l => l.route && l.route.path === '/chat');
      assert.ok(chatLayer, 'POST /chat route should exist');

      const req = {
        body: {
          messages: [{ role: 'user', content: 'Explain 22K vs 18K gold purity' }]
        }
      };
      const res = createMockRes();
      await chatLayer.route.stack[0].handle(req, res);

      assert.equal(res.statusCode, 200);
      const reply = res.body?.choices?.[0]?.message?.content || '';
      assert.match(reply, /22K/i);
      assert.match(reply, /Orynza/i);
      assert.doesNotMatch(reply, /Nexus Hub/i);
      assert.ok(Array.isArray(res.body.recommendations));
    } finally {
      if (origKey !== undefined) process.env.GROQ_API_KEY = origKey;
    }
  });

  it('4. Support Ticket schema defaults status to Open and generates TKT-* number', () => {
    const doc = new Contact({
      name: 'Priya Mehta',
      email: 'priya@orynza.com',
      subject: 'Hallmark certificate query',
      message: 'Please confirm the BIS HUID number for my gold bangle order.'
    });
    assert.equal(doc.status, 'Open');
    assert.equal(doc.priority, 'Normal');
    assert.equal(doc.category, 'General');
    assert.match(doc.ticketNumber, /^TKT-\d{6}-\d{3}$/);
  });

  it('5. Admin Newsletter broadcast and Support Ticket resolution routes are registered', () => {
    const contactPaths = contactRouter.stack.filter(l => l.route).map(l => `${Object.keys(l.route.methods)[0].toUpperCase()} ${l.route.path}`);
    const adminPaths = adminApiRouter.stack.filter(l => l.route).map(l => `${Object.keys(l.route.methods)[0].toUpperCase()} ${l.route.path}`);

    assert.ok(contactPaths.includes('POST /'));
    assert.ok(contactPaths.includes('GET /my-tickets'));
    assert.ok(adminPaths.includes('GET /tickets'));
    assert.ok(adminPaths.includes('POST /tickets/:id/resolve'));
    assert.ok(adminPaths.includes('GET /newsletter'));
    assert.ok(adminPaths.includes('POST /newsletter/send'));
  });
});
