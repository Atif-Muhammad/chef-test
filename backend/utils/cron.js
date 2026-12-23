const cron = require('node-cron');
const Visit = require('../models/user-models/Visit');
const User = require('../models/user-models/User');
const { sendVisitReminder } = require('../services/shared/email.service');
const { createNotification, templates: notiTemplates } = require('../services/shared/notification.service');

// Reminds (in-app alert + email) every pending/confirmed booking within the next 48h that hasn't had one.
// Idempotent (reminderSent flag), so running it more than once a day is harmless.
async function runVisitReminders() {
  const now = new Date();
  const threshold48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const eligibleVisits = await Visit.find({
    visitDate: { $lte: threshold48h, $gte: now },
    reminderSent: false,
    status: { $in: ['pending', 'confirmed'] },
  }).populate('userId');

  let sent = 0;
  for (const visit of eligibleVisits) {
    if (!visit.userId) continue;

    try {
      // The in-app alert decides "sent", so a failed email never causes a second alert on the next run
      const alert = await createNotification(notiTemplates.clientUpcomingReminder({ client: visit.userId, visit }));
      await sendVisitReminder(visit.userId, visit).catch((err) => {
        if (!alert) throw err;
        console.error(`[CRON ERROR] Reminder email failed for visit ${visit._id}:`, err.message);
      });
      visit.reminderSent = true;
      await visit.save();
      sent += 1;
      console.log(`[CRON] Reminder sent to ${visit.userId.email} for visit ${visit._id}`);
    } catch (sendErr) {
      console.error(`[CRON ERROR] Failed sending reminder for visit ${visit._id}:`, sendErr.message);
    }
  }
  return { checked: eligibleVisits.length, sent };
}

// Long-running server: in-process schedule. On Vercel the same job runs via vercel.json "crons"
// hitting GET /api/cron/visit-reminders (see server.js).
function setupReminderCron() {
  // Run every day at 08:00 AM
  cron.schedule('0 8 * * *', async () => {
    console.log('[CRON] Running daily 48h menu reminder check...');
    try {
      await runVisitReminders();
    } catch (err) {
      console.error('[CRON ERROR] Menu reminder job encountered an error:', err);
    }
  });

  console.log('[CRON] 48h reminder cron job scheduled.');
}

module.exports = {
  setupReminderCron,
  runVisitReminders,
};
