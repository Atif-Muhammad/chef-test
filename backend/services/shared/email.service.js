const nodemailer = require('nodemailer');
const env = require('../../config/env');
const emailTemplates = require('../../utils/emailTemplates');
const Admin = require('../../models/admin-models/Admin');
const adminAlerts = require('../../utils/emailTemplates/adminAlerts.template');

const smtpConfigured = Boolean(env.SMTP_USER && env.SMTP_PASS);
if (!smtpConfigured) {
  console.warn('[EMAIL] SMTP_USER/SMTP_PASS are empty: mock mode, emails are logged to the console instead of sent.');
}

let transporter = null;

function getTransporter() {
  if (!transporter) {
    if (smtpConfigured) {
      transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465, // 465 = implicit TLS; 587/25 upgrade with STARTTLS
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
        // Fail fast instead of hanging a request when the SMTP server is unreachable
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
      });
    } else {
      // Development mock transporter
      transporter = {
        sendMail: async (mailOptions) => {
          console.log('[MOCK EMAIL SENT]', {
            to: mailOptions.to,
            subject: mailOptions.subject,
            text: mailOptions.text,
          });
          return { messageId: 'mock-email-' + Date.now() };
        },
      };
    }
  }
  return transporter;
}

// Every email goes through here. Callers must `await` it: on serverless hosts (Vercel) work left
// running after the response is sent may be frozen, so un-awaited emails can silently never leave.
function send(to, { subject, text }) {
  return getTransporter().sendMail({ from: env.EMAIL_FROM, to, subject, text });
}

// Every email about a booking ends with its number; Chef Missy's also have it in the subject
const withBooking = (message, visit) =>
  visit?.bookingNumber ? { ...message, text: `${message.text}\n\nBooking number: ${visit.bookingNumber}` } : message;
const withBookingSubject = (message, visit) =>
  visit?.bookingNumber ? { ...withBooking(message, visit), subject: `${message.subject} (${visit.bookingNumber})` } : message;

const sendVerificationCodeEmail = (email, name, code, purpose) =>
  send(email, emailTemplates.verificationCode({ name, code, purpose }));

const sendSubmissionConfirmation = (user, visit, dishes) =>
  send(user.email, withBooking(emailTemplates.orderSubmission({ user, visit, dishes }), visit));

// Alerts every admin account about a newly submitted menu
async function sendAdminNewOrderAlert(client, visit, dishes) {
  const admins = await Admin.find().select('email');
  const recipients = admins.map((a) => a.email).filter(Boolean);
  if (recipients.length === 0) return null;
  return send(recipients.join(', '), withBookingSubject(emailTemplates.adminNewOrderAlert({ client, visit, dishes }), visit));
}

// One alert email to every admin account (logged instead of sent while SMTP is not set up)
async function sendAdminEmail(message) {
  const admins = await Admin.find().select('email');
  const recipients = admins.map((x) => x.email).filter(Boolean);
  if (recipients.length === 0) return null;
  return send(recipients.join(', '), message);
}
const sendAdminMenuChanged = (data) => sendAdminEmail(withBookingSubject(adminAlerts.menuChanged(data), data.visit));
const sendAdminDateRequest = (data) => sendAdminEmail(withBookingSubject(adminAlerts.dateRequest(data), data.visit));
const sendAdminChangeRequest = (data) => sendAdminEmail(withBookingSubject(adminAlerts.changeRequest(data), data.visit));
const sendAdminDietaryUpdate = (data) => sendAdminEmail(adminAlerts.dietaryUpdate(data));

const sendVisitReminder = (user, visit) => send(user.email, withBooking(emailTemplates.visitReminder({ user, visit }), visit));

const sendVisitStatusUpdateEmail = (user, visit, updateType, extra = {}) =>
  send(user.email, withBooking(emailTemplates.visitStatusUpdate({ user, visit, updateType, ...extra }), visit));

const sendShoppingListSharedEmail = (user, visit, shoppingList) =>
  send(user.email, withBooking(emailTemplates.shoppingListShared({ user, visit, shoppingList }), visit));

const sendConfirmedAndSharedEmail = (user, visit, shoppingList) =>
  send(user.email, withBooking(emailTemplates.confirmedAndShared({ user, visit, shoppingList }), visit));

const sendIncompleteAppointmentInvitation = (user, visit, missingItems = []) =>
  send(user.email, withBooking(emailTemplates.incompleteAppointment({ user, visit, missingItems }), visit));

module.exports = {
  // false until SMTP_USER/SMTP_PASS are set: email-dependent steps (sign-up codes, reset codes) are then
  // skipped or replaced, and notification emails are only logged, so every request still goes through
  emailEnabled: smtpConfigured,
  sendVerificationCodeEmail,
  sendSubmissionConfirmation,
  sendAdminNewOrderAlert,
  sendAdminMenuChanged,
  sendAdminChangeRequest,
  sendAdminDateRequest,
  sendAdminDietaryUpdate,
  sendVisitReminder,
  sendVisitStatusUpdateEmail,
  sendShoppingListSharedEmail,
  sendConfirmedAndSharedEmail,
  sendIncompleteAppointmentInvitation,
};
