// Security self-check: node scripts/checkSecurity.js
// Verifies headers, rate limiting (per IP and per signed-in account) and Mongo operator stripping. No DB needed.
const assert = require('assert');
const express = require('express');
const cookieParser = require('cookie-parser');
const { securityHeaders, sanitizeInput, rateLimit, authLimiter } = require('../middleware/security.middleware');
const { signAccessToken } = require('../middleware/auth.middleware');

const app = express();
app.set('trust proxy', 1);
app.use(securityHeaders);
app.post('/login', authLimiter, (req, res) => res.json({}));
app.use(rateLimit({ windowMs: 60000, max: 3 }));
app.use(express.json());
app.use(cookieParser());
app.use(sanitizeInput);
app.all('/echo', (req, res) => res.json({ body: req.body, query: req.query }));

const server = app.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, headers = {}) =>
    fetch(`${base}/echo?status[$ne]=x&ok=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

  try {
    // Headers + sanitizing
    const res = await post({ email: { $ne: null }, nested: { 'a.b': 1, keep: 2 }, list: [{ $where: 'x' }] });
    assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
    const { body, query } = await res.json();
    assert.deepStrictEqual(body, { email: {}, nested: { keep: 2 }, list: [{}] });
    assert.deepStrictEqual(query, { status: {}, ok: '1' });

    // IP limit: 3 allowed, 4th blocked with Retry-After
    await post({});
    await post({});
    const blocked = await post({});
    assert.strictEqual(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);

    // A signed-in account gets its own bucket (not the exhausted IP one), and is limited too
    const token = signAccessToken({ _id: 'abc', email: 'a@x.io' }, 'client');
    const auth = { Authorization: `Bearer ${token}` };
    for (let i = 0; i < 3; i++) assert.strictEqual((await post({}, auth)).status, 200);
    assert.strictEqual((await post({}, auth)).status, 429);

    // Behind the Vercel rewrite: visitors have separate login limits, and faking the IP header still hits the cap
    process.env.VERCEL = '1';
    const login = async (ip) => (await fetch(`${base}/login`, { method: 'POST', headers: { 'x-vercel-forwarded-for': ip } })).status;
    for (let i = 0; i < 20; i++) assert.strictEqual(await login('1.1.1.1'), 200);
    assert.strictEqual(await login('1.1.1.1'), 429);
    assert.strictEqual(await login('2.2.2.2'), 200);
    let last;
    for (let i = 0; i < 300; i++) last = await login(`fake-${i}`);
    assert.strictEqual(last, 429);

    console.log('All security checks passed');
    process.exitCode = 0;
  } catch (err) {
    console.error('Security check FAILED:', err.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
