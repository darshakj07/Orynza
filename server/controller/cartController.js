const Cart = require('../model/Cart');
const Product = require('../model/product');
const Order = require('../model/order');
const Seller = require('../model/seller');
const User = require('../model/user');
const PlatformSetting = require('../model/platformSetting');
const { createNotification } = require('../utils/audit');

async function computeCartCount(userId) {
  const cart = await Cart.findOne({ userId });
  if (!cart || !cart.items) return 0;
  return cart.items.reduce((acc, item) => acc + (item.quantity || 0), 0);
}

exports.addToCart = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    if (!req.session?.user) {
      return res.status(401).json({ success: false, message: 'Please sign in to add items to your bag.' });
    }
    const userId = req.session.user._id;

    let cart = await Cart.findOne({ userId });
    if (!cart) cart = new Cart({ userId, items: [] });

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Jewellery piece not found.' });

    if (product.approvalStatus !== 'Approved') {
      return res.status(400).json({ success: false, message: 'This piece is not approved for purchase.' });
    }

    if (product.createdBy && product.createdBy.toString() === userId.toString()) {
      return res.status(403).json({ success: false, message: 'You cannot add your own store listing to your bag.' });
    }

    if (product.stock <= 0) {
      return res.status(400).json({ success: false, message: 'This piece is currently out of stock.' });
    }

    const itemIndex = cart.items.findIndex(item => item.productId.toString() === productId);
    const requestedQuantity = Math.max(1, parseInt(quantity, 10) || 1);

    if (itemIndex > -1) {
      const newQuantity = cart.items[itemIndex].quantity + requestedQuantity;
      if (newQuantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Only ${product.stock} available in vault stock.`
        });
      }
      cart.items[itemIndex].quantity = newQuantity;
    } else {
      if (requestedQuantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock. Only ${product.stock} available.`
        });
      }
      cart.items.push({ productId, quantity: requestedQuantity });
    }

    await cart.save();
    const cartCount = cart.items.reduce((acc, item) => acc + (item.quantity || 0), 0);
    res.status(200).json({ success: true, message: 'Added to your shopping bag', cartCount });
  } catch (err) {
    console.error('Add to cart error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.getCart = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const cart = await Cart.findOne({ userId }).populate({
      path: 'items.productId',
      populate: [
        { path: 'createdBy', select: 'name email' },
        { path: 'seller', select: 'businessName slug commissionRate' },
        { path: 'category', select: 'name slug' }
      ]
    });

    if (!cart) {
      return res.status(200).json({ success: true, cart: { items: [] }, cartCount: 0 });
    }

    const validItems = cart.items.filter(
      item => item.productId && item.productId.approvalStatus === 'Approved'
    );
    if (validItems.length !== cart.items.length) {
      cart.items = validItems.map(i => ({ productId: i.productId._id, quantity: i.quantity }));
      await cart.save();
    }

    const cartCount = validItems.reduce((acc, item) => acc + (item.quantity || 0), 0);
    res.status(200).json({
      success: true,
      cart: { _id: cart._id, userId: cart.userId, items: validItems },
      cartCount
    });
  } catch (err) {
    console.error('Get cart error:', err);
    res.status(500).json({ success: false, message: 'Failed to load shopping bag' });
  }
};

exports.updateCartItem = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const userId = req.session.user._id;
    const parsedQty = parseInt(quantity, 10);

    const cart = await Cart.findOne({ userId });
    if (!cart) return res.status(404).json({ success: false, message: 'Shopping bag not found' });

    const itemIndex = cart.items.findIndex(item => item.productId.toString() === productId);
    if (itemIndex > -1) {
      if (parsedQty <= 0) {
        cart.items.splice(itemIndex, 1);
      } else {
        const product = await Product.findById(productId);
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
        if (parsedQty > product.stock) {
          return res.status(400).json({
            success: false,
            message: `Only ${product.stock} pieces available.`
          });
        }
        cart.items[itemIndex].quantity = parsedQty;
      }
      await cart.save();
      const cartCount = cart.items.reduce((acc, item) => acc + (item.quantity || 0), 0);
      return res.status(200).json({ success: true, message: 'Bag updated', cartCount });
    }

    res.status(404).json({ success: false, message: 'Item not found in bag' });
  } catch (err) {
    console.error('Update cart error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.removeFromCart = async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.session.user._id;

    const cart = await Cart.findOne({ userId });
    if (!cart) return res.status(404).json({ success: false, message: 'Bag not found' });

    cart.items = cart.items.filter(item => item.productId.toString() !== productId);
    await cart.save();
    const cartCount = cart.items.reduce((acc, item) => acc + (item.quantity || 0), 0);

    res.status(200).json({ success: true, message: 'Removed from bag', cartCount });
  } catch (err) {
    console.error('Remove cart item error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.syncCart = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const incoming = Array.isArray(req.body?.items) ? req.body.items : [];
    if (incoming.length === 0) {
      const count = await computeCartCount(userId);
      return res.status(200).json({ success: true, cartCount: count, mergedCount: 0 });
    }

    let cart = await Cart.findOne({ userId });
    if (!cart) cart = new Cart({ userId, items: [] });

    let mergedCount = 0;
    for (const entry of incoming.slice(0, 30)) {
      const productId = entry?.productId;
      const qty = Math.max(1, parseInt(entry?.quantity, 10) || 1);
      if (!productId) continue;

      const product = await Product.findById(productId);
      if (!product || product.approvalStatus !== 'Approved' || product.stock <= 0) continue;
      if (product.createdBy && product.createdBy.toString() === userId.toString()) continue;

      const idx = cart.items.findIndex(item => item.productId.toString() === product._id.toString());
      if (idx > -1) {
        cart.items[idx].quantity = Math.min(product.stock, cart.items[idx].quantity + qty);
      } else {
        cart.items.push({ productId: product._id, quantity: Math.min(product.stock, qty) });
      }
      mergedCount += 1;
    }

    await cart.save();
    const cartCount = cart.items.reduce((acc, item) => acc + (item.quantity || 0), 0);
    res.status(200).json({ success: true, message: 'Shopping bag synced', cartCount, mergedCount });
  } catch (err) {
    console.error('Sync cart error:', err);
    res.status(500).json({ success: false, message: 'Failed to sync shopping bag' });
  }
};

exports.clearCart = async (req, res) => {
  try {
    const userId = req.session.user._id;
    await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } });
    res.status(200).json({ success: true, message: 'Shopping bag cleared', cartCount: 0 });
  } catch (err) {
    console.error('Clear cart error:', err);
    res.status(500).json({ success: false, message: 'Failed to clear bag' });
  }
};

exports.checkoutShowController = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const cart = await Cart.findOne({ userId }).populate({
      path: 'items.productId',
      populate: [
        { path: 'createdBy', select: 'name email' },
        { path: 'seller', select: 'businessName slug' },
        { path: 'category', select: 'name slug' }
      ]
    });

    const validItems = cart
      ? cart.items.filter(item => item.productId && item.productId.approvalStatus === 'Approved')
      : [];
    if (validItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Your shopping bag is empty.' });
    }

    const subtotal = validItems.reduce((sum, i) => sum + i.productId.price * i.quantity, 0);
    const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

    res.status(200).json({
      success: true,
      cart: { _id: cart._id, items: validItems },
      subtotal,
      items: validItems,
      razorpay: {
        enabled: razorpayConfigured,
        keyId: razorpayConfigured ? process.env.RAZORPAY_KEY_ID : null
      }
    });
  } catch (err) {
    console.error('Checkout show error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.processCartOrder = async (req, res) => {
  try {
    const {
      address,
      phone,
      paymentMethod = 'COD',
      razorpayOrderId = '',
      razorpayPaymentId = '',
      saveAddress = false,
      addressMeta = null
    } = req.body;
    const userId = req.session.user._id;

    if (!address || address.trim().length < 10) {
      return res.status(400).json({ success: false, message: 'Please provide a complete shipping address.' });
    }
    if (!phone || !/^[0-9]{10}$/.test(String(phone).trim())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid 10-digit mobile number.' });
    }

    const cart = await Cart.findOne({ userId }).populate({
      path: 'items.productId',
      populate: [
        { path: 'createdBy', select: 'name email' },
        { path: 'seller', select: 'businessName commissionRate' }
      ]
    });

    const validItems = cart
      ? cart.items.filter(item => item.productId && item.productId.approvalStatus === 'Approved')
      : [];
    if (validItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Your shopping bag is empty.' });
    }

    // Verify stock for every item first
    for (const item of validItems) {
      if (item.quantity > item.productId.stock) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${item.productId.name}". Only ${item.productId.stock} available.`
        });
      }
    }

    const settings = await PlatformSetting.findOne({ key: 'global' }).lean();
    const defaultComm = settings?.defaultCommissionRate ?? 8;

    const createdOrders = await Promise.all(
      validItems.map(async item => {
        const prod = item.productId;
        const sellerDoc = prod.seller || (await Seller.findOne({ user: prod.createdBy?._id || prod.createdBy }).lean());
        const commissionRate = sellerDoc?.commissionRate ?? defaultComm;
        const totalPrice = prod.price * item.quantity;
        const commissionAmount = Math.round((totalPrice * commissionRate) / 100);
        const sellerNetAmount = Math.max(0, totalPrice - commissionAmount);
        const estimatedDelivery = new Date(Date.now() + (prod.shippingDays || 5) * 24 * 60 * 60 * 1000);

        const [order] = await Promise.all([
          Order.create({
            buyer: userId,
            seller: prod.createdBy?._id || prod.createdBy,
            sellerProfile: sellerDoc?._id || null,
            product: prod._id,
            productDetails: {
              name: prod.name,
              price: prod.price,
              images: prod.images,
              metalType: prod.metalType,
              purity: prod.purity,
              sku: prod.sku
            },
            quantity: item.quantity,
            totalPrice,
            commissionRate,
            commissionAmount,
            sellerNetAmount,
            shippingAddress: address.trim(),
            phone: String(phone).trim(),
            paymentMethod,
            paymentStatus: paymentMethod === 'Razorpay' && razorpayPaymentId ? 'Completed' : 'Pending',
            razorpayOrderId,
            razorpayPaymentId,
            status: paymentMethod === 'Razorpay' && razorpayPaymentId ? 'Confirmed' : 'Pending',
            shipping: {
              carrier: 'Sequel Insured Jewellery Logistics',
              estimatedDelivery
            }
          }),
          Product.findByIdAndUpdate(prod._id, {
            $inc: { stock: -item.quantity, salesCount: item.quantity }
          })
        ]);

        // Fire seller notification asynchronously so checkout returns immediately
        createNotification({
          userId: prod.createdBy?._id || prod.createdBy,
          title: `New Jewellery Order ${order.orderNumber}`,
          message: `Order received for ${prod.name} (Qty: ${item.quantity}) — ₹${totalPrice.toLocaleString('en-IN')}.`,
          type: 'order',
          link: '/seller/orders'
        }).catch(() => {});

        return order;
      })
    );

    cart.items = [];
    await cart.save();

    // Non-blocking background tasks: optional address save & buyer confirmation notification
    if (saveAddress && addressMeta && addressMeta.line1 && addressMeta.city && addressMeta.state && addressMeta.pincode) {
      User.findById(userId)
        .then(buyerDoc => {
          if (!buyerDoc) return;
          const alreadyExists = (buyerDoc.addresses || []).some(
            a => a.line1 === addressMeta.line1.trim() && a.pincode === String(addressMeta.pincode).trim()
          );
          if (!alreadyExists) {
            buyerDoc.addresses.push({
              label: (addressMeta.label || 'Delivery').trim(),
              fullName: (addressMeta.fullName || buyerDoc.name).trim(),
              phone: String(phone).trim(),
              line1: addressMeta.line1.trim(),
              line2: (addressMeta.line2 || '').trim(),
              city: addressMeta.city.trim(),
              state: addressMeta.state.trim(),
              pincode: String(addressMeta.pincode).trim(),
              isDefault: buyerDoc.addresses.length === 0
            });
            return buyerDoc.save();
          }
        })
        .catch(addrErr => console.warn('Could not auto-save checkout address:', addrErr.message));
    }

    if (createdOrders.length > 0) {
      const orderNumbers = createdOrders.map(o => o.orderNumber).join(', ');
      createNotification({
        userId,
        title: `Order Confirmed (${orderNumbers})`,
        message: `Your Orynza order (${createdOrders.length} ${createdOrders.length === 1 ? 'piece' : 'pieces'}) has been received with complimentary insured vault shipping.`,
        type: 'order',
        link: '/account?tab=orders'
      }).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Your Orynza order has been placed with insured vault shipping!',
      orders: createdOrders,
      cartCount: 0
    });
  } catch (err) {
    console.error('Process cart order error:', err);
    res.status(500).json({ success: false, message: 'Failed to place order.' });
  }
};

exports.getCartCount = async (req, res) => {
  try {
    if (!req.session?.user) return res.json({ success: true, count: 0 });
    const count = await computeCartCount(req.session.user._id);
    res.status(200).json({ success: true, count });
  } catch (err) {
    console.error('API Cart Count Error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
