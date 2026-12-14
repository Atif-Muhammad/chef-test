const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./config/db');
const env = require('./config/env');
const errorHandler = require('./middleware/errorHandler');
const { securityHeaders, sanitizeInput, apiLimiter, authLimiter, requireStringCredentials } = require('./middleware/security.middleware');
const { setupReminderCron, runVisitReminders } = require('./utils/cron');

// Routes
const authRoutes = require('./routes/shared/auth.routes');
const dishRoutes = require('./routes/shared/dish.routes');
const dishController = require('./controllers/shared/dish.controller');
const userRoutes = require('./routes/user-routes/user.routes');
const adminRoutes = require('./routes/admin-routes/admin.routes');
const notificationRoutes = require('./routes/shared/notification.routes');

const app = express();

// Security baseline: hide stack fingerprint, trust the first proxy hop (Vercel / reverse proxy)
// so req.ip is the real client IP for rate limiting, and send security headers on every response.
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);

// Connect Database initially (non-blocking for serverless warm-up)
connectDB().catch((err) => {
  console.warn('Initial DB Connection Warning:', err.message);
});

// CORS configuration supporting credentials and dynamic origins
const clientOrigin = new URL(env.CLIENT_URL).origin; // invalid CLIENT_URL fails at startup
const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (Postman, curl, server-to-server)
    if (!origin) return callback(null, true);
    // Exact hostname / origin checks (substring checks let "localhost.evil.com" or "app.com.evil.com" through)
    let hostname;
    try {
      hostname = new URL(origin).hostname;
    } catch {
      return callback(null, false);
    }
    const isAllowed =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.vercel.app') ||
      origin === clientOrigin;
    // Unknown origins get no CORS headers, so browsers block the response
    return callback(null, isAllowed);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  exposedHeaders: ['Set-Cookie'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Rate limits run before the DB middleware so request floods never reach MongoDB
app.use('/api', apiLimiter);
app.use(
  ['/api/auth/login', '/api/auth/admin-login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/auth/verify-code'],
  authLimiter
);

// Middleware to ensure DB connection is ready before handling requests (crucial in serverless)
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// Body parsers & cookies
// The recipe-library import posts every dish (with method and ingredients) in one request: allow a larger body there only
app.use('/api/admin/dishes/bulk-import', express.json({ limit: '5mb' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(sanitizeInput);
app.use(
  ['/api/auth/login', '/api/auth/admin-login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/auth/verify-code'],
  requireStringCredentials
);

// Static file storage for dish images with explicit MIME types
if (express.static.mime && express.static.mime.define) {
  express.static.mime.define({
    'image/jpeg': ['jfif', 'jpe', 'jpeg', 'jpg'],
    'image/png': ['png'],
    'image/webp': ['webp'],
  });
}
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

// Master Allergens public/shared lookup
const Allergy = require('./models/shared/Allergy');
app.get('/api/allergens', async (req, res, next) => {
  try {
    const allergens = await Allergy.find().sort({ name: 1 });
    res.json({ allergens });
  } catch (err) {
    next(err);
  }
});

// Mount Routes
// RBAC: scheduler endpoint (Vercel Cron). Idempotent; if CRON_SECRET is set on the host, Vercel sends it as a Bearer token and it is enforced.
app.get('/api/cron/visit-reminders', async (req, res, next) => {
  try {
    if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
      return res.status(401).json({ message: 'Unauthorized.' });
    }
    return res.json(await runVisitReminders());
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.get('/api/categories', dishController.getCategories);
app.use('/api/dishes', dishRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

// User routes (mount under /api directly to handle /api/visits, /api/favourites, /api/users/profile)
const userRouterWrapper = express.Router();
userRouterWrapper.use('/users', userRoutes);
userRouterWrapper.use(userRoutes);
app.use('/api', userRouterWrapper);

// Global Error Handler
app.use(errorHandler);

// Setup Cron Jobs (only in persistent server mode, not serverless)
if (!process.env.VERCEL) {
  setupReminderCron();
}

// Start HTTP server only in standalone / local development mode
if (!process.env.VERCEL) {
  const PORT = env.PORT;
  app.listen(PORT, () => {
    console.log(`PrivateChefMissy Server running on port ${PORT} in ${env.NODE_ENV} mode`);
  });
}

module.exports = app;
