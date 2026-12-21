const Product = require('../model/product');
const Order = require('../model/order');
const Category = require('../model/category');
const productSchema = require('../validations/productValidation');
const orderSchema = require('../validations/orderValidation');

function isJsonRequest(req) {
  return (
    req.originalUrl.startsWith('/api') ||
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json'))
  );
}

function attachRatingStats(productDoc, currentUserId = null) {
  const obj = typeof productDoc.toObject === 'function' ? productDoc.toObject() : { ...productDoc };
  const ratings = obj.ratings || [];
  const ratingCount = ratings.length;
  const avgRating = ratingCount > 0
    ? Number((ratings.reduce((sum, r) => sum + (r.rating || 0), 0) / ratingCount).toFixed(1))
    : 0;
  const creatorId = obj.createdBy?._id ? obj.createdBy._id.toString() : obj.createdBy?.toString();
  obj.avgRating = avgRating;
  obj.ratingCount = ratingCount;
  obj.isOwner = Boolean(currentUserId && creatorId && creatorId === currentUserId.toString());
  return obj;
}

async function productController(req, res) {
  try {
    const products = await Product.find({ createdBy: req.session.user._id })
      .populate('category')
      .sort({ _id: -1 });

    if (isJsonRequest(req)) {
      return res.json({
        success: true,
        products: products.map(p => attachRatingStats(p, req.session.user._id))
      });
    }

    res.render('product', {
      products,
      activePage: 'product',
      user: req.session.user,
      title: 'Products'
    });
  } catch (err) {
    console.error(err);
    if (isJsonRequest(req)) return res.status(500).json({ success: false, message: 'Failed to load your products' });
    res.status(500).send('Internal Server Error');
  }
}

async function getCategoriesController(req, res) {
  try {
    const categories = await Category.find({}).sort({ name: 1 });
    res.json({ success: true, categories });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to load categories' });
  }
}

async function getProductByIdController(req, res) {
  try {
    const { id } = req.params;
    const product = await Product.findById(id)
      .populate('createdBy', 'name email role')
      .populate('category', 'name description')
      .populate('ratings.userId', 'name');

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const currentUserId = req.session?.user?._id || null;
    const enriched = attachRatingStats(product, currentUserId);

    let canRate = false;
    let userRating = null;
    if (currentUserId) {
      const purchased = await Order.findOne({
        buyer: currentUserId,
        product: id,
        $or: [{ paymentStatus: 'Completed' }, { status: 'Delivered' }]
      });
      canRate = Boolean(purchased);
      userRating = (product.ratings || []).find(
        r => (r.userId?._id || r.userId)?.toString() === currentUserId.toString()
      ) || null;
    }

    res.json({ success: true, product: enriched, canRate, userRating });
  } catch (err) {
    console.error('Get product by ID error:', err);
    res.status(500).json({ success: false, message: 'Failed to load product details' });
  }
}

async function insertShowController(req, res) {
  try {
    const categories = await Category.find({}).sort({ name: 1 });
    res.render('insert', {
      title: 'Insert',
      activePage: 'insert',
      user: req.session.user,
      old: {},
      categories
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function insertController(req, res) {
  try {
    const bodyData = {
      ...req.body,
      images: req.files ? req.files.map(f => f.filename) : []
    };

    const { error } = productSchema.validate(bodyData);
    if (error) {
      if (isJsonRequest(req)) {
        return res.status(400).json({ success: false, message: error.details[0].message });
      }
      const categories = await Category.find({}).sort({ name: 1 });
      return res.status(400).render('insert', {
        layout: 'layouts/main',
        title: 'Insert',
        activePage: 'insert',
        user: req.session.user,
        errorMessage: error.details[0].message,
        old: req.body,
        categories
      });
    }

    const productData = {
      name: req.body.name.trim(),
      price: Number(req.body.price),
      description: req.body.description || '',
      stock: parseInt(req.body.stock, 10) || 0,
      category: req.body.category,
      images: req.files ? req.files.map(file => `/uploads/${file.filename}`) : [],
      createdBy: req.session.user._id
    };

    const created = await Product.create(productData);
    const populated = await Product.findById(created._id).populate('category').populate('createdBy', 'name');

    if (isJsonRequest(req)) {
      return res.status(201).json({
        success: true,
        message: 'Product listed successfully!',
        product: populated
      });
    }
    res.redirect('/products');
  } catch (err) {
    console.error('Insert product error:', err);
    if (isJsonRequest(req)) {
      return res.status(500).json({ success: false, message: 'Failed to create product' });
    }
    res.status(500).send('Internal Server Error');
  }
}

async function deleteController(req, res) {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);
    if (!product) {
      if (isJsonRequest(req)) return res.status(404).json({ success: false, message: 'Product not found' });
      return res.redirect('/products');
    }

    const user = req.session.user;
    const isOwner = product.createdBy && product.createdBy.toString() === user._id.toString();
    const isAdminUser = user.role === 'admin' || (user.role === 'subadmin' && user.permissions?.includes('productDelete'));

    if (!isOwner && !isAdminUser) {
      if (isJsonRequest(req)) return res.status(403).json({ success: false, message: 'You are not allowed to delete this product' });
      return res.status(403).send('Forbidden');
    }

    await Product.findByIdAndDelete(id);
    if (isJsonRequest(req)) {
      return res.json({ success: true, message: 'Product deleted successfully' });
    }
    req.flash('success', 'Product deleted successfully.');
    res.redirect('/products');
  } catch (err) {
    console.error('Delete product error:', err);
    if (isJsonRequest(req)) return res.status(500).json({ success: false, message: 'Failed to delete product' });
    res.status(500).send('Internal Server Error');
  }
}

async function editControllerDisplay(req, res) {
  try {
    const { id } = req.params;
    const product = await Product.findById(id).populate('category');
    const categories = await Category.find({}).sort({ name: 1 });
    res.render('edit', {
      product,
      title: 'Edit Product',
      activePage: 'product',
      errorMessage: null,
      user: req.session.user,
      categories
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function editControllerSubmit(req, res) {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);
    if (!product) {
      if (isJsonRequest(req)) return res.status(404).json({ success: false, message: 'Product not found' });
      return res.redirect('/products');
    }

    const user = req.session.user;
    const isOwner = product.createdBy && product.createdBy.toString() === user._id.toString();
    const isAdminUser = user.role === 'admin' || (user.role === 'subadmin' && user.permissions?.includes('productEdit'));
    if (!isOwner && !isAdminUser) {
      if (isJsonRequest(req)) return res.status(403).json({ success: false, message: 'You are not authorized to edit this product' });
      return res.status(403).send('Forbidden');
    }

    const bodyData = {
      name: req.body.name,
      price: req.body.price,
      description: req.body.description,
      stock: req.body.stock,
      category: req.body.category,
      images: (req.files && req.files.length > 0) ? req.files.map(f => f.filename) : product.images
    };

    const { error } = productSchema.validate(bodyData);
    if (error) {
      if (isJsonRequest(req)) {
        return res.status(400).json({ success: false, message: error.details[0].message });
      }
      const categories = await Category.find({}).sort({ name: 1 });
      return res.status(400).render('edit', {
        product,
        title: 'Edit Product',
        activePage: 'product',
        errorMessage: error.details[0].message,
        user: req.session.user,
        categories
      });
    }

    const updateData = {
      name: req.body.name.trim(),
      price: Number(req.body.price),
      description: req.body.description || '',
      stock: parseInt(req.body.stock, 10) || 0,
      category: req.body.category
    };

    if (req.files && req.files.length > 0) {
      updateData.images = req.files.map(file => `/uploads/${file.filename}`);
    }

    const updated = await Product.findByIdAndUpdate(id, updateData, { returnDocument: 'after' })
      .populate('category')
      .populate('createdBy', 'name');

    if (isJsonRequest(req)) {
      return res.json({ success: true, message: 'Product updated successfully!', product: updated });
    }
    res.redirect('/products');
  } catch (err) {
    console.error('Edit product error:', err);
    if (isJsonRequest(req)) return res.status(500).json({ success: false, message: 'Failed to update product' });
    res.status(500).send('Internal Server Error');
  }
}

async function buyShowController(req, res) {
  try {
    const { id } = req.params;
    const product = await Product.findById(id).populate('createdBy', 'name');
    if (!product) return res.status(404).send('Product not found');

    if (product.createdBy && product.createdBy._id.toString() === req.session.user._id.toString()) {
      req.flash('error', 'You cannot buy your own product.');
      return res.redirect('/marketplace');
    }
    if (product.stock <= 0) {
      req.flash('error', 'This product is out of stock.');
      return res.redirect('/marketplace');
    }
    res.render('order-summary', { product, user: req.session.user, errorMessage: null, title: 'Order Summary', activePage: '' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
}

async function buySubmitController(req, res) {
  try {
    const { id } = req.params;
    const { error } = orderSchema.validate(req.body);
    const { quantity, address, phone } = req.body;
    const qty = parseInt(quantity, 10) || 0;

    const product = await Product.findById(id).populate('createdBy', 'name');
    if (!product) {
      if (isJsonRequest(req)) return res.status(404).json({ success: false, message: 'Product not found' });
      return res.status(404).send('Product not found');
    }

    if (product.createdBy && product.createdBy._id.toString() === req.session.user._id.toString()) {
      if (isJsonRequest(req)) return res.status(403).json({ success: false, message: 'You cannot buy your own product.' });
      return res.redirect('/marketplace');
    }

    if (qty <= 0) {
      if (isJsonRequest(req)) return res.status(400).json({ success: false, message: 'Please select a valid quantity.' });
      return res.status(400).render('order-summary', { product, user: req.session.user, errorMessage: 'Please select a valid quantity.' });
    }

    if (qty > product.stock) {
      if (isJsonRequest(req)) return res.status(400).json({ success: false, message: `Only ${product.stock} available in stock.` });
      return res.status(400).render('order-summary', { product, user: req.session.user, errorMessage: 'Requested quantity exceeds available stock.' });
    }

    if (error) {
      if (isJsonRequest(req)) return res.status(400).json({ success: false, message: error.details[0].message });
      return res.status(400).render('order-summary', {
        product,
        user: req.session.user,
        errorMessage: error.details[0].message,
        title: 'Order Summary',
        activePage: ''
      });
    }

    product.stock -= qty;
    await product.save();

    const order = await Order.create({
      buyer: req.session.user._id,
      seller: product.createdBy._id || product.createdBy,
      product: product._id,
      productDetails: {
        name: product.name,
        price: product.price,
        images: product.images
      },
      quantity: qty,
      totalPrice: qty * product.price,
      shippingAddress: address.trim(),
      phone: phone.trim(),
      status: 'Pending',
      paymentStatus: 'Pending'
    });

    if (isJsonRequest(req)) {
      return res.status(201).json({ success: true, message: 'Order placed successfully!', order });
    }
    req.flash('success', 'Order placed successfully.');
    res.redirect('/own-items');
  } catch (err) {
    console.error('Buy submit error:', err);
    if (isJsonRequest(req)) return res.status(500).json({ success: false, message: 'Failed to place order' });
    res.status(500).send('Internal Server Error');
  }
}

async function marketplaceController(req, res) {
  try {
    const { q, min, max, cat, sort, hideOwn } = req.query;
    const query = { stock: { $gt: 0 } };

    const categories = await Category.find({}).sort({ name: 1 });

    if (req.session.user && hideOwn === 'true') {
      query.createdBy = { $ne: req.session.user._id };
    }

    if (cat) {
      query.category = cat;
    }

    if (q && q.trim()) {
      const regex = { $regex: q.trim(), $options: 'i' };
      query.$or = [{ name: regex }, { description: regex }];
    }

    if (min || max) {
      query.price = {};
      if (min) query.price.$gte = Number(min);
      if (max) query.price.$lte = Number(max);
    }

    let sortObj = { _id: -1 };
    if (sort === 'price_asc') sortObj = { price: 1 };
    else if (sort === 'price_desc') sortObj = { price: -1 };

    const rawProducts = await Product.find(query)
      .populate('createdBy', 'name')
      .populate('category', 'name')
      .sort(sortObj);

    const currentUserId = req.session?.user?._id || null;
    let products = rawProducts.map(p => attachRatingStats(p, currentUserId));

    if (sort === 'rating') {
      products.sort((a, b) => b.avgRating - a.avgRating || b.ratingCount - a.ratingCount);
    }

    res.status(200).json({
      success: true,
      products,
      categories,
      filters: { q: q || '', min: min || '', max: max || '', cat: cat || '', sort: sort || 'newest' }
    });
  } catch (err) {
    console.error('Marketplace error:', err);
    res.status(500).json({ success: false, message: 'Failed to load marketplace' });
  }
}

async function salesController(req, res) {
  try {
    const userId = req.session.user._id;
    const orders = await Order.find({ seller: userId })
      .populate('buyer', 'name email phone')
      .populate('product', 'name images')
      .sort({ createdAt: -1 });

    if (isJsonRequest(req)) {
      const totalOrders = orders.length;
      const totalRevenue = orders
        .filter(o => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + (o.totalPrice || 0), 0);
      const pendingOrders = orders.filter(o => o.status === 'Pending' || o.status === 'Processing').length;
      const deliveredOrders = orders.filter(o => o.status === 'Delivered').length;

      return res.json({
        success: true,
        orders,
        stats: { totalOrders, totalRevenue, pendingOrders, deliveredOrders }
      });
    }

    res.render('sales', { user: req.session.user, orders, title: 'My Sales', activePage: 'my-sales' });
  } catch (err) {
    console.error('Sales error:', err);
    if (isJsonRequest(req)) return res.status(500).json({ success: false, message: 'Failed to load sales' });
    res.status(500).send('Internal Server Error');
  }
}

async function addRating(req, res) {
  try {
    const { id } = req.params;
    const { rating, review } = req.body;
    const userId = req.session.user._id;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const hasPurchased = await Order.findOne({
      buyer: userId,
      product: id,
      $or: [{ paymentStatus: 'Completed' }, { status: 'Delivered' }]
    });

    if (!hasPurchased) {
      return res.status(403).json({ success: false, message: 'You can only rate products after delivery or payment completion.' });
    }

    const existingRatingIndex = product.ratings.findIndex(r => r.userId.toString() === userId.toString());
    if (existingRatingIndex !== -1) {
      product.ratings[existingRatingIndex].rating = Number(rating);
      product.ratings[existingRatingIndex].review = review || '';
      product.ratings[existingRatingIndex].createdAt = Date.now();
    } else {
      product.ratings.push({
        userId,
        rating: Number(rating),
        review: review || ''
      });
    }

    await product.save();
    res.json({ success: true, message: 'Thank you! Your review has been submitted.' });
  } catch (err) {
    console.error('Add rating error:', err);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
}

module.exports = {
  productController,
  getCategoriesController,
  getProductByIdController,
  insertController,
  deleteController,
  editControllerDisplay,
  editControllerSubmit,
  insertShowController,
  buyShowController,
  buySubmitController,
  marketplaceController,
  salesController,
  addRating
};
