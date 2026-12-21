const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config();

const dns = require('dns');
try {
  if (process.env.CUSTOM_DNS !== 'false') {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    if (dns.promises && dns.promises.setServers) {
      dns.promises.setServers(['8.8.8.8', '1.1.1.1']);
    }
  }
} catch (_) {
  // Ignore DNS override failures in restricted environments
}

const express = require('express');
const fs = require('fs');
const mongoose = require('mongoose');
const session = require('express-session');
const flash = require('express-flash');
const MongoDBStore = require('connect-mongodb-session')(session);
const cors = require('cors');
const visitTracker = require('./middleware/visitTracker');
const { securityHeaders, createRateLimiter } = require('./middleware/security');
const seedPlatform = require('./utils/seedPlatform');

const app = express();
const PORT = process.env.PORT || 4000;
const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';
const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/orynza';

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);

const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const defaultDevOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4000'
];
const allowedOrigins = [...new Set([...defaultDevOrigins, ...configuredOrigins])];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || !isProd || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
  })
);

app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration (uses MongoDBStore outside tests)
let sessionStore;
if (!isTest) {
  sessionStore = new MongoDBStore(
    {
      uri: mongoUri,
      collection: 'sessions'
    },
    error => {
      if (error) console.error('Session store connection error:', error.message);
    }
  );
  sessionStore.on('error', error => {
    console.error('Session store runtime error:', error.message);
  });
}

const crossSiteCookies = process.env.CROSS_SITE_COOKIES === 'true';

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'orynza_luxury_session_secret_change_in_prod',
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 7,
      httpOnly: true,
      secure: isProd && (crossSiteCookies || process.env.SECURE_COOKIE === 'true'),
      sameSite: crossSiteCookies ? 'none' : 'lax'
    },
    ...(sessionStore ? { store: sessionStore } : {}),
    resave: false,
    saveUninitialized: false
  })
);

app.use(flash());
app.use(visitTracker);

// Rate limiters
const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 60, message: 'Too many authentication attempts. Please try again later.' });
const apiLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 400 });

// ================= API ROUTES =================
const authRoutes = require('./routes/api/authRoutes');
const productApiRoutes = require('./routes/api/productRoutes');
const sellerApiRoutes = require('./routes/api/sellerRoutes');
const orderApiRoutes = require('./routes/api/orderRoutes');
const adminApiRoutes = require('./routes/api/adminApiRoutes');
const cartApiRoutes = require('./routes/api/cartRoutes');
const aiRoutes = require('./routes/api/aiRoutes');
const contactRoutes = require('./routes/api/contactRoutes');
const newsletterRoutes = require('./routes/api/newsletterRoutes');

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    brand: 'Orynza Luxury Jewellery Marketplace',
    status: 'ok',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'connecting',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/products', apiLimiter, productApiRoutes);
app.use('/api/seller', apiLimiter, sellerApiRoutes);
app.use('/api/orders', apiLimiter, orderApiRoutes);
app.use('/api/admin', apiLimiter, adminApiRoutes);
app.use('/api/cart', apiLimiter, cartApiRoutes);
app.use('/api/ai', apiLimiter, aiRoutes);
app.use('/api/contact', apiLimiter, contactRoutes);
app.use('/api/newsletter', apiLimiter, newsletterRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Root info
app.get('/', (req, res) => {
  res.json({
    success: true,
    brand: 'Orynza API',
    docs: '/api/health'
  });
});

// Centralized Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

if (require.main === module) {
  mongoose
    .connect(mongoUri, { maxPoolSize: 20 })
    .then(async () => {
      console.log('Connected to MongoDB');
      await seedPlatform();
    })
    .catch(err => {
      console.error('Failed to connect to MongoDB:', err.message);
    });

  app.listen(PORT, () => {
    console.log(`Orynza Backend API running on http://localhost:${PORT}`);
  });
}

module.exports = app;
