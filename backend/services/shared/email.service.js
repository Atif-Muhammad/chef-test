const nodemailer = require('nodemailer');
const env = require('../../config/env');
const emailTemplates = require('../../utils/emailTemplates');
const Admin = require('../../models/admin-models/Admin');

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

const sendVerificationCodeEmail = (email, name, code, purpose) =>
  send(email, emailTemplates.verificationCode({ name, code, purpose }));

const sendSubmissionConfirmation = (user, visit, dishes) =>
  send(user.email, emailTemplates.orderSubmission({ user, visit, dishes }));

// Alerts every admin account about a newly submitted menu
async function sendAdminNewOrderAlert(client, visit, dishes) {
  const admins = await Admin.find().select('email');
  const recipients = admins.map((a) => a.email).filter(Boolean);
  if (recipients.length === 0) return null;
  return send(recipients.join(', '), emailTemplates.adminNewOrderAlert({ client, visit, dishes }));
}

const sendVisitReminder = (user, visit) => send(user.email, emailTemplates.visitReminder({ user, visit }));

const sendVisitStatusUpdateEmail = (user, visit, updateType) =>
  send(user.email, emailTemplates.visitStatusUpdate({ user, visit, updateType }));

const sendShoppingListSharedEmail = (user, visit, shoppingList) =>
  send(user.email, emailTemplates.shoppingListShared({ user, visit, shoppingList }));

const sendIncompleteAppointmentInvitation = (user, visit, missingItems = []) =>
  send(user.email, emailTemplates.incompleteAppointment({ user, visit, missingItems }));

module.exports = {
  // false until SMTP_USER/SMTP_PASS are set: email-dependent steps (sign-up codes, reset codes) are then
  // skipped or replaced, and notification emails are only logged, so every request still goes through
  emailEnabled: smtpConfigured,
  sendVerificationCodeEmail,
  sendSubmissionConfirmation,
  sendAdminNewOrderAlert,
  sendVisitReminder,
  sendVisitStatusUpdateEmail,
  sendShoppingListSharedEmail,
  sendIncompleteAppointmentInvitation,
};
