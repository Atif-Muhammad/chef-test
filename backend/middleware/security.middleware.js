const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { extractTokens } = require('./auth.middleware');

/**
 * Baseline security headers for every response (helmet-style, no dependency).
 */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

/**
 * Strips MongoDB operator keys ($gt, $ne, ...) and dotted paths from user input so
 * payloads like { "email": { "$ne": null } } or ?status[$ne]=x can't reach a query.
 */
function stripOperators(value) {
  if (Array.isArray(value)) return value.forEach(stripOperators);
  if (!value || typeof value !== 'object' || Buffer.isBuffer(value)) return;
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) delete value[key];
    else stripOperators(value[key]);
  }
}

function sanitizeInput(req, res, next) {
  stripOperators(req.body);
  stripOperators(req.query);
  stripOperators(req.params);
  next();
}

/**
 * Real visitor IP. In production the frontend's Vercel rewrite forwards API calls, so req.ip can be
 * Vercel's own address, shared by every visitor; Vercel passes the visitor in x-vercel-forwarded-for.
 * A direct caller may be able to fake that header, so authLimiter also caps by req.ip.
 */
function clientIp(req) {
  const forwarded = process.env.VERCEL && req.get('x-vercel-forwarded-for');
  return forwarded ? forwarded.split(',')[0].trim() : req.ip;
}

/**
 * Rate-limit key: the verified account id when the request carries a valid session
 * (so a signed-in user can't escape limits by rotating IPs), otherwise the client IP.
 * Only verifies the JWT signature; no DB lookup, so floods never reach MongoDB.
 */
function clientKey(req) {
  const { accessToken } = extractTokens(req);
  if (accessToken) {
    try {
      return `user:${jwt.verify(accessToken, env.JWT_ACCESS_SECRET).id}`;
    } catch {
      // Invalid/expired token: fall back to IP
    }
  }
  return `ip:${clientIp(req)}`;
}

/**
 * Fixed-window rate limiter. Responds 429 with Retry-After once `max` requests
 * from one key land inside `windowMs`.
 * ponytail: counters live in process memory, so each server/serverless instance counts
 * separately and restarts reset them. Move the Map to Redis/Upstash if traffic grows or
 * limits must be exact across instances.
 */
function rateLimit({ windowMs, max, key = clientKey, message = 'Too many requests. Please slow down and try again shortly.' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of hits) if (entry.resetAt <= now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const k = key(req);
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }
    entry.count += 1;
    res.setHeader('RateLimit-Limit', max);
    res.setHeader('RateLimit-Remaining', Math.max(0, max - entry.count));
    if (entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({ message });
    }
    next();
  };
}

// Whole API: 600 requests / 5 min per account or IP (~2 req/s sustained; normal UI use is far below)
const apiLimiter = rateLimit({ windowMs: 5 * 60 * 1000, max: 600 });

// Credential endpoints: 20 attempts / 15 min per visitor against brute force and email flooding,
// plus a looser cap on the connecting address so a faked visitor IP can't bypass the limit
const AUTH_LIMIT = { windowMs: 15 * 60 * 1000, message: 'Too many attempts. Please wait 15 minutes and try again.' };
const authLimiter = [
  rateLimit({ ...AUTH_LIMIT, max: 300, key: (req) => `ip:${req.ip}` }),
  rateLimit({ ...AUTH_LIMIT, max: 20, key: (req) => `ip:${clientIp(req)}` }),
];

// Credential endpoints: identity fields must be plain strings (rejects objects/arrays before controllers call string methods)
const CREDENTIAL_FIELDS = ['email', 'password', 'name', 'code', 'newPassword'];
function requireStringCredentials(req, res, next) {
  const bad = CREDENTIAL_FIELDS.find((f) => req.body?.[f] !== undefined && typeof req.body[f] !== 'string');
  if (bad) return res.status(400).json({ message: `Invalid ${bad}.` });
  next();
}

module.exports = { securityHeaders, sanitizeInput, rateLimit, apiLimiter, authLimiter, requireStringCredentials, stripOperators };
