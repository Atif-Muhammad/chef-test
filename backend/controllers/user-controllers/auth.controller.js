const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../../models/user-models/User');
const env = require('../../config/env');
const {
  signAccessToken,
  signRefreshToken,
  extractTokens,
  setAuthCookies,
  clearAuthCookie,
} = require('../../middleware/auth.middleware');
const { sendVerificationCodeEmail, sendAdminDietaryUpdate, emailEnabled } = require('../../services/shared/email.service');
const { createNotification, templates: notiTemplates } = require('../../services/shared/notification.service');
const { getAppSettings, whatsappLink } = require('../../services/shared/appSettings.service');
const { issueCode, checkCode, discardCode } = require('../../services/shared/verificationCode.service');

const normalizeEmail = (email) => String(email || '').toLowerCase().trim();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Same rule the sign-up form shows: at least 8 characters with a letter and a number
const isStrongPassword = (pw) => typeof pw === 'string' && pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
const PASSWORD_RULE = 'Password must be at least 8 characters with a number and a letter.';

// Issues a code and emails it; if the email can't be sent the code is discarded so the user can retry at once
async function emailCode(email, name, purpose) {
  const code = await issueCode(email, purpose);
  try {
    await sendVerificationCodeEmail(email, name, code, purpose);
  } catch (err) {
    console.error(`[EMAIL ERROR] Failed to send ${purpose} code:`, err.message);
    await discardCode(email, purpose);
    throw Object.assign(new Error('We could not send the email right now. Please try again in a moment.'), { status: 502 });
  }
}

// Step 1 of sign-up: email a 4-digit code to the address the user entered
const EMAIL_UNAVAILABLE = 'Email is not available right now. Please contact Chef Missy for help with your account.';

// Tells the sign-up / forgot-password pages whether the email code steps are active
// Public config: whether email codes are on, and Chef Missy's WhatsApp link (Booking settings) for the website footer
exports.getAuthConfig = async (req, res, next) => {
  try {
    const { whatsappNumber } = await getAppSettings();
    return res.json({ emailVerification: emailEnabled, whatsappLink: whatsappLink(whatsappNumber) });
  } catch (err) {
    next(err);
  }
};

exports.sendSignupCode = async (req, res, next) => {
  try {
    if (!emailEnabled) return res.status(503).json({ message: EMAIL_UNAVAILABLE });
    const email = normalizeEmail(req.body.email);
    const name = String(req.body.name || '').trim();
    if (!name || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Please enter your full name and a valid email address.' });
    }
    if (await User.exists({ email })) {
      return res.status(409).json({ message: 'An account with this email already exists. Please log in instead.' });
    }
    await emailCode(email, name, 'signup');
    return res.json({ message: `We sent a 4-digit code to ${email}.` });
  } catch (err) {
    next(err);
  }
};

// Checks a code without using it up (sign-up step 2 / reset step 2); the final step re-checks and consumes it
exports.verifyCode = async (req, res, next) => {
  try {
    const { code, purpose } = req.body;
    if (!['signup', 'reset'].includes(purpose)) {
      return res.status(400).json({ message: 'Invalid verification request.' });
    }
    await checkCode(normalizeEmail(req.body.email), purpose, code);
    return res.json({ message: 'Code verified.' });
  } catch (err) {
    next(err);
  }
};

exports.register = async (req, res, next) => {
  try {
    const { name, password, allergies, code } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({ message: PASSWORD_RULE });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Email ownership proof: the code sent in step 1 (used up here). Skipped while SMTP isn't
    // configured, otherwise nobody could sign up; it switches on automatically once SMTP is set.
    if (emailEnabled) await checkCode(email, 'signup', code, { consume: true });

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: name.trim(),
      email,
      passwordHash,
      allergies: Array.isArray(allergies) ? allergies : [],
      role_client: true,
    });

    // Allergies declared at sign-up reach Chef Missy the same way as later profile changes
    const allergyDiff = listDiff([], user.allergies);
    if (allergyDiff) await alertDietaryUpdate(user, allergyDiff, null);

    const accessToken = signAccessToken(user, 'client');
    const refreshToken = signRefreshToken(user, 'client');
    setAuthCookies(res, accessToken, refreshToken);

    return res.status(201).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        allergies: user.allergies,
        role: 'client',
      },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    if (user.status === 'terminated') {
      return res.status(403).json({
        message: 'Your account has been terminated by administrator. Access revoked.',
        terminated: true,
      });
    }

    const accessToken = signAccessToken(user, 'client');
    const refreshToken = signRefreshToken(user, 'client');
    setAuthCookies(res, accessToken, refreshToken);

    return res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        photoUrl: user.photoUrl || '',
        allergies: user.allergies,
        status: user.status || 'active',
        role: 'client',
      },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    if (!emailEnabled) return res.status(503).json({ message: EMAIL_UNAVAILABLE });
    const email = normalizeEmail(req.body.email);
    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account is registered with this email address.' });
    }

    await emailCode(email, user.name, 'reset');
    return res.json({ message: `We sent a 4-digit code to ${email}.` });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { code, newPassword } = req.body;
    const email = normalizeEmail(req.body.email);
    if (!email || !newPassword) {
      return res.status(400).json({ message: 'Email, code and new password are required.' });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({ message: PASSWORD_RULE });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account is registered with this email address.' });
    }

    await checkCode(email, 'reset', code, { consume: true });

    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    await user.save();

    const accessToken = signAccessToken(user, 'client');
    const refreshToken = signRefreshToken(user, 'client');
    setAuthCookies(res, accessToken, refreshToken);

    return res.json({
      message: 'Password successfully updated!',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        allergies: user.allergies,
        role: 'client',
      },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

exports.refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = extractTokens(req);
    if (!refreshToken) {
      return res.status(401).json({ message: 'Refresh token required.' });
    }

    const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
    let account = null;

    if (decoded.role === 'admin') {
      const Admin = require('../../models/admin-models/Admin');
      const admin = await Admin.findById(decoded.id).select('-passwordHash');
      if (admin) account = { id: admin._id, name: admin.name, email: admin.email, role: 'admin' };
    } else {
      const client = await User.findById(decoded.id).select('-passwordHash');
      if (client) {
        if (client.status === 'terminated') {
          return res.status(403).json({
            message: 'Your account has been terminated by administrator. Access revoked.',
            terminated: true,
          });
        }
        account = { id: client._id, name: client.name, email: client.email, role: 'client', status: client.status || 'active' };
      }
    }

    if (!account) {
      return res.status(401).json({ message: 'Account associated with session no longer exists.' });
    }

    const newAccessToken = signAccessToken(account, account.role);
    const newRefreshToken = signRefreshToken(account, account.role);
    setAuthCookies(res, newAccessToken, newRefreshToken);

    return res.json({
      accessToken: newAccessToken,
      role: account.role,
      user: account,
    });
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired refresh token.' });
  }
};

exports.logout = (req, res) => {
  clearAuthCookie(res);
  return res.json({ message: 'Logged out successfully.' });
};

exports.getMe = (req, res) => {
  if (req.userTerminated || (req.user && req.user.role === 'client' && (req.user.status === 'terminated' || req.user.status !== 'active'))) {
    clearAuthCookie(res);
    return res.status(403).json({
      message: 'Your account has been terminated by administrator. Access revoked.',
      terminated: true,
      status: 'terminated',
    });
  }
  if (!req.user) {
    return res.status(401).json({ message: 'Not authenticated.' });
  }
  return res.json({ user: req.user });
};

// Email + in-app alert to Chef Missy, linked to the client profile. Failures are logged, never block the client.
function alertDietaryUpdate(user, allergies, preferences, requestsChanged) {
  return Promise.all([
    sendAdminDietaryUpdate({ client: user, allergies, preferences, requestsChanged }).catch((err) =>
      console.error('[EMAIL ERROR] Failed to send allergy update email:', err.message)
    ),
    createNotification(notiTemplates.adminDietaryUpdate({ client: user, allergies, preferences, requestsChanged })).catch((err) =>
      console.error('[NOTIFICATION ERROR] Failed to create allergy update notification:', err.message)
    ),
  ]);
}

// Case-insensitive added/removed between two lists; null when nothing changed
function listDiff(before = [], after = []) {
  const key = (v) => String(v).trim().toLowerCase();
  const was = new Map(before.map((v) => [key(v), String(v).trim()]));
  const now = new Map((after || []).map((v) => [key(v), String(v).trim()]));
  const added = [...now.keys()].filter((k) => !was.has(k)).map((k) => now.get(k));
  const removed = [...was.keys()].filter((k) => !now.has(k)).map((k) => was.get(k));
  return added.length || removed.length ? { added, removed } : null;
}

exports.updateProfile = async (req, res, next) => {
  try {
    const {
      name,
      photoUrl,
      allergies,
      phone,
      location,
      dob,
      gender,
      dietaryPreferences,
      dislikedIngredients,
      adultsCount,
      childrenCount,
      childrenAges,
      specialRequests,
    } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    const allergiesBefore = [...(user.allergies || [])];
    const preferencesBefore = [...(user.dietaryPreferences || [])];
    const requestsBefore = user.specialRequests || '';

    if (name !== undefined) user.name = name.trim();
    if (photoUrl !== undefined) user.photoUrl = photoUrl.trim();
    if (Array.isArray(allergies)) user.allergies = allergies;
    if (phone !== undefined) user.phone = phone.trim();
    if (location !== undefined) user.location = location.trim();
    if (dob !== undefined) user.dob = dob.trim();
    if (gender !== undefined) user.gender = gender.trim();
    if (Array.isArray(dietaryPreferences)) user.dietaryPreferences = dietaryPreferences;
    if (Array.isArray(dislikedIngredients)) user.dislikedIngredients = dislikedIngredients;
    if (adultsCount !== undefined) user.adultsCount = Math.max(1, parseInt(adultsCount, 10) || 2);
    if (childrenCount !== undefined) user.childrenCount = Math.max(0, parseInt(childrenCount, 10) || 0);
    if (childrenAges !== undefined) user.childrenAges = childrenAges.trim();
    if (specialRequests !== undefined) user.specialRequests = specialRequests.trim();

    await user.save();

    // Tell Chef Missy when allergies, dietary preferences or special requests changed (email + in-app alert, linked to the profile)
    const allergyDiff = listDiff(allergiesBefore, user.allergies);
    const preferenceDiff = listDiff(preferencesBefore, user.dietaryPreferences);
    const requestsChanged = (user.specialRequests || '') !== requestsBefore;
    if (allergyDiff || preferenceDiff || requestsChanged) await alertDietaryUpdate(user, allergyDiff, preferenceDiff, requestsChanged);

    return res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        photoUrl: user.photoUrl || '',
        dob: user.dob,
        gender: user.gender,
        dietaryPreferences: user.dietaryPreferences,
        dislikedIngredients: user.dislikedIngredients,
        adultsCount: user.adultsCount,
        childrenCount: user.childrenCount,
        childrenAges: user.childrenAges,
        specialRequests: user.specialRequests,
        allergies: user.allergies,
        role: 'client',
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.uploadProfilePhoto = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file uploaded.' });
    }

    const clientId = String(req.user.id || req.user._id);
    const relativeUrl = `/uploads/clients/${clientId}/${req.file.filename}`;

    const user = await User.findById(clientId);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    // Clean up old avatar file from disk if present
    if (user.photoUrl && user.photoUrl.startsWith('/uploads/clients/')) {
      const oldPath = path.join(__dirname, '..', '..', user.photoUrl.replace(/^\//, ''));
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (e) {
          console.warn('Could not delete old avatar:', e.message);
        }
      }
    }

    user.photoUrl = relativeUrl;
    await user.save();

    return res.json({
      message: 'Profile photo updated successfully.',
      photoUrl: relativeUrl,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        photoUrl: user.photoUrl,
        dob: user.dob,
        gender: user.gender,
        dietaryPreferences: user.dietaryPreferences,
        dislikedIngredients: user.dislikedIngredients,
        adultsCount: user.adultsCount,
        childrenCount: user.childrenCount,
        childrenAges: user.childrenAges,
        specialRequests: user.specialRequests,
        allergies: user.allergies,
        role: 'client',
      },
    });
  } catch (err) {
    next(err);
  }
};
