// RBAC self-check: node scripts/checkRbac.js
// Stubs account lookups (no DB needed) and asserts each role is allowed/denied per router.
// "Allowed" means the guard let the request through (status is not 401/403); the
// controller itself may then fail with 500 because DB commands are disabled.
const assert = require('assert');
const express = require('express');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const Admin = require('../models/admin-models/Admin');
const User = require('../models/user-models/User');
const { signAccessToken } = require('../middleware/auth.middleware');

mongoose.set('bufferCommands', false);
const id = new mongoose.Types.ObjectId();
Admin.findById = () => ({ select: async () => ({ _id: id, name: 'A', email: 'a@x.io' }) });
let clientStatus = 'active';
User.findById = () => ({ select: async () => ({ _id: id, name: 'C', email: 'c@x.io', status: clientStatus }) });

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', require('../routes/shared/auth.routes'));
app.use('/api/dishes', require('../routes/shared/dish.routes'));
app.use('/api/admin', require('../routes/admin-routes/admin.routes'));
app.use('/api/notifications', require('../routes/shared/notification.routes'));
app.use('/api', require('../routes/user-routes/user.routes'));
app.use((err, req, res, next) => res.status(500).end());

const tokens = {
  anon: null,
  admin: signAccessToken({ _id: id, email: 'a@x.io' }, 'admin'),
  client: signAccessToken({ _id: id, email: 'c@x.io' }, 'client'),
};

// [method, path, roles allowed]
const cases = [
  ['GET', '/api/admin/dishes', ['admin']],
  ['DELETE', `/api/admin/dishes/${id}`, ['admin']],
  ['GET', '/api/admin/clients', ['admin']],
  ['POST', '/api/admin/shopping-list/multi', ['admin']],
  ['GET', '/api/admin/analytics/stats', ['admin']],
  ['GET', '/api/visits/history', ['client']],
  ['GET', '/api/favourites', ['client']],
  ['PUT', '/api/profile', ['client']],
  ['GET', '/api/notifications', ['admin', 'client']],
  ['GET', '/api/dishes', ['anon', 'admin', 'client']],
  ['GET', '/api/booking-config', ['client']],
  ['POST', `/api/visits/${id}/date-request`, ['client']],
  ['POST', `/api/admin/visits/${id}/change-requests/${id}/decision`, ['admin']],
  ['GET', `/api/admin/visits/${id}/menu`, ['admin']],
  ['PUT', `/api/admin/visits/${id}/menu`, ['admin']],
  ['POST', `/api/visits/${id}/change-request`, ['client']],
  ['POST', `/api/admin/visits/${id}/confirm-and-share`, ['admin']],
  ['PATCH', `/api/admin/visits/${id}/change-requests/${id}`, ['admin']],
  ['PUT', '/api/admin/settings/booking', ['admin']],
];

const server = app.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  let failed = 0;
  for (const [method, path, allowed] of cases) {
    for (const [role, token] of Object.entries(tokens)) {
      const res = await fetch(base + path, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const passed = ![401, 403].includes(res.status);
      try {
        assert.strictEqual(passed, allowed.includes(role));
      } catch {
        failed++;
        console.error(`FAIL ${method} ${path} as ${role}: got ${res.status}`);
      }
    }
  }
  // Terminated clients are blocked (403, terminated: true) on client and shared routes
  clientStatus = 'terminated';
  for (const path of ['/api/visits/history', '/api/notifications']) {
    const res = await fetch(base + path, { headers: { Authorization: `Bearer ${tokens.client}` } });
    const body = await res.json().catch(() => ({}));
    if (res.status !== 403 || !body.terminated) {
      failed++;
      console.error(`FAIL terminated client on ${path}: got ${res.status}`);
    }
  }
  server.close();
  console.log(failed ? `${failed} RBAC check(s) failed` : `All ${cases.length * 3 + 2} RBAC checks passed`);
  process.exit(failed ? 1 : 0);
});
