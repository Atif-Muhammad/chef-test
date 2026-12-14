const express = require('express');
const router = express.Router();
const notificationController = require('../../controllers/shared/notification.controller');
const { authorize } = require('../../middleware/auth.middleware');

// RBAC: admins and active clients; controller scopes results by role
const member = authorize('admin', 'client');

router.get('/', member, notificationController.getNotifications);
router.patch('/read-all', member, notificationController.markAllAsRead);
router.patch('/:id/read', member, notificationController.markAsRead);

module.exports = router;
