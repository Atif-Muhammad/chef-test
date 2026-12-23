const express = require('express');
const router = express.Router();
const userAuthController = require('../../controllers/user-controllers/auth.controller');
const adminAuthController = require('../../controllers/admin-controllers/auth.controller');
const { optionalAuth } = require('../../middleware/auth.middleware');

// RBAC: public auth endpoints (session resolved inside controllers / optionalAuth)
router.get('/config', userAuthController.getAuthConfig);
router.post('/register/send-code', userAuthController.sendSignupCode);
router.post('/verify-code', userAuthController.verifyCode);
router.post('/register', userAuthController.register);
router.post('/login', userAuthController.login);
router.post('/admin-login', adminAuthController.adminLogin);
router.post('/logout', userAuthController.logout);
router.post('/refresh', userAuthController.refreshToken);
router.get('/me', optionalAuth, userAuthController.getMe);
router.post('/forgot-password', userAuthController.forgotPassword);
router.post('/reset-password', userAuthController.resetPassword);

module.exports = router;
