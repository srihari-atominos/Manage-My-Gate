import express from 'express';
import mongoose from 'mongoose';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

import config from './src/config/config.js';
import swaggerRouter from './src/routes/swagger.routes.js';
import apiRouter from './src/routes/api.routes.js';
import amenityManagementRouter from './src/features/amenityManagement/amenityManagement.router.js';
import { pageNotFound, errorHandler } from './src/middlewares/error.middleware.js';
import responseHandler from './src/middlewares/responseHandler.middleware.js';
import correlationIdMiddleware from './src/middlewares/correlationId.middleware.js';
import httpLoggerMiddleware from './src/middlewares/httpLogger.middleware.js';
import sanitizeRequest from './src/middlewares/sanitize.middleware.js';
import { apiLimiter } from './src/middlewares/rateLimiter.middleware.js';
import maintenanceGuard from './src/middlewares/maintenance.middleware.js';
import { serveAzureBlobFallback } from './src/middlewares/azureUploadSync.middleware.js';
import { parseProtectedUploadPath } from './src/utils/uploadUrlSigner.util.js';
import { requireSignedUpload } from './src/middlewares/uploadSignature.middleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust reverse proxy (Cloudflare -> Nginx -> Docker ingress) to properly identify real client IPs.
// Set TRUST_PROXY_HOPS=2 when behind Cloudflare + Nginx, or 1 for a single reverse proxy.
const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || '', 10);
app.set('trust proxy', Number.isFinite(trustProxyHops) && trustProxyHops >= 0 ? trustProxyHops : (config.nodeEnv === 'production' ? 2 : 1));

// Disable ETag generation to prevent 304 Not Modified empty-body responses on dynamic API endpoints
app.set('etag', false);

// Set up Correlation ID tracking and HTTP logging first
app.use(correlationIdMiddleware);
app.use(httpLoggerMiddleware);

// Gzip/deflate compression for all API payloads over 1KB
app.use(compression({
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
}));

const defaultAllowedHeaders = [
  'Content-Type',
  'Authorization',
  'X-Request-ID',
  'x-request-id',
  'X-Client-Type',
  'x-client-type',
  'X-Client-Source',
  'x-client-source',
  'x-organization-id',
  'X-Organization-ID',
  'x-org-id',
  'X-Org-ID',
  'x-role',
  'X-Role',
  'x-villa-id',
  'X-Villa-ID',
  'X-User-ID',
  'x-user-id',
  'x-idempotency-key',
  'X-Idempotency-Key',
  'x-gateway-event-id',
  'X-Gateway-Event-ID',
  'Accept',
  'Origin',
  'X-Requested-With',
  'x-requested-with'
];

// Set up CORS
app.use(cors((req, callback) => {
  const reqHeaders = req.headers['access-control-request-headers'];
  const extraHeaders = reqHeaders ? reqHeaders.split(',').map((h) => h.trim()) : [];

  callback(null, {
    origin: (origin, cb) => {
      // Allow requests with no origin (like mobile apps, curl, postman)
      if (!origin) return cb(null, true);
      
      // In development mode, allow any localhost, 127.0.0.1, [::1], or private IP subnet origins
      // Local/private-network origins are only trusted outside production.
      const isDev = config.nodeEnv !== 'production';
      const isLocal = isDev && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/i.test(origin);
      
      if (
        isLocal ||
        config.cors.allowedOrigins.indexOf(origin) !== -1
      ) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [...new Set([...defaultAllowedHeaders, ...extraHeaders])],
    exposedHeaders: ['X-Request-ID', 'x-request-id']
  });
}));

// Set up Helmet with least-privilege Content Security Policy, cross-origin resource policy for images/assets, and allow popups for Google OAuth
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'", 'https:', 'data:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'self'"],
      baseUri: ["'self'"],
    },
  },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Standard body-parsers with rawBody capture for webhooks
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie parser
app.use(cookieParser());

// Strip Mongo operator keys ($where, $ne, ...) from untrusted input to block NoSQL injection
app.use(sanitizeRequest);

// Attach standard response helper
app.use(responseHandler);

// Static public folder with explicit cross-origin headers
const staticOptions = {
  setHeaders: (res, filePath) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    // Personal uploads are gated by signed URLs; don't also grant any website fetch() access to them.
    if (!parseProtectedUploadPath(path.relative(__dirname, filePath))) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
  }
};

app.use('/.well-known', express.static(path.join(__dirname, 'public', '.well-known')));
// Issue report screenshots are private: never served statically. Community/platform admins fetch
// them through the authenticated GET /api/v1/support/reports/attachments/:filename endpoint.
// Staff photos are served by signed URL (/technicians/:id/photo), expense files and issue report
// screenshots by authenticated routes. Static access would bypass those checks.
const PRIVATE_UPLOAD_FOLDERS = new Set(['issuereports', 'staff-photos', 'expenses']);
app.use(['/uploads', '/public'], (req, res, next) => {
  // Compare what express.static will actually open: it decodes the URL after route matching.
  let requested = null;
  try {
    requested = decodeURIComponent(req.path);
  } catch {
    requested = null;
  }
  const isPrivate =
    requested === null ||
    requested.split(/[\\/]+/).some((segment) => PRIVATE_UPLOAD_FOLDERS.has(segment.toLowerCase().replace(/[. ]+$/, '')));
  if (isPrivate) return res.status(404).json({ success: false, message: 'Not found' });

  // Personal uploads need the signed URL the API issues with them (?exp=&sig=); bare links no longer work.
  return requireSignedUpload(requested, req, res, next);
});
app.use('/public/uploads', express.static(path.join(__dirname, 'uploads'), staticOptions));
app.use('/public/uploads', serveAzureBlobFallback);
app.use('/public', express.static(path.join(__dirname, 'public'), staticOptions));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), staticOptions));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads'), staticOptions));
app.use('/uploads', serveAzureBlobFallback);

// Ensure dynamic API responses are not cached by intermediate proxies or browsers
app.use(['/api', '/api/v1', '/api/v2'], (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// Planned maintenance: API calls answer 503 with a readable reason (see maintenance.middleware.js)
app.use(['/api', '/api/v1', '/api/v2'], maintenanceGuard);

// Global per-IP throttle (webhooks are signature-verified and excluded). v2 (amenities) included.
app.use(['/api', '/api/v1', '/api/v2'], (req, res, next) => (
  /^\/(v1\/)?(webhooks?|payments\/webhook)/.test(req.path) ? next() : apiLimiter(req, res, next)
));

// Mount API routes at /api and /api/v1
app.use('/api', apiRouter);
app.use('/api/v1', apiRouter);

// Mount Amenity Management Subsystem v2 API (supports both aliases)
app.use(['/api/v2/amenity-management', '/api/v2/amenities'], amenityManagementRouter);

// Public fallback route for invoice deep links when testing against backend server directly
app.use('/billing', (req, res, next) => {
  if (req.path.startsWith('/invoice/')) {
    const invoiceId = req.path.split('/invoice/')[1]?.split('?')[0];
    const token = req.query.t;
    const redirectUrl = token
      ? `/api/billing-links/invoice/${encodeURIComponent(invoiceId)}?t=${encodeURIComponent(token)}`
      : `/api/billing-links/invoice/${encodeURIComponent(invoiceId)}`;
    return res.redirect(redirectUrl);
  }
  next();
});

// Health check routes (DB-aware so uptime monitors and load balancers catch DB outages)
app.get(['/health', '/api/health'], (req, res) => {
  const dbState = mongoose.connection.readyState; // 0=disconnected, 1=connected, 2=connecting, 3=disconnecting
  const isDbConnected = dbState === 1;
  const statusCode = isDbConnected ? 200 : 503;

  res.status(statusCode).json({
    success: isDbConnected,
    message: isDbConnected ? 'Backend API is healthy' : 'Backend API degraded: database disconnected',
    data: {
      status: isDbConnected ? 'UP' : 'DEGRADED',
      database: isDbConnected ? 'CONNECTED' : 'DISCONNECTED',
      service: 'ManageMyGate API',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    }
  });
});

// API paths must never fall through to the Swagger UI in non-production environments.
// Returning a JSON 404 keeps client-side error handling and monitoring accurate.
app.use(['/api', '/api/v1', '/api/v2'], pageNotFound);
// Privacy policy public route
app.get('/privacy-policy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'privacy-policy.html'));
});

// Terms of service public route (Apple App Store Guideline 1.2 & 2.1)
app.get('/terms', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'terms.html'));
});

// Refund & cancellation policy public route
app.get('/refund-policy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'refund-policy.html'));
});

// API docs expose the full attack surface, so they are not served in production
if (config.nodeEnv !== 'production') {
  app.use('/', swaggerRouter);
}

// Error handling middlewares
app.use(pageNotFound);
app.use(errorHandler);

export default app;
