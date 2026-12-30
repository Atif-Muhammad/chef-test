const cron = require('node-cron');
const Visit = require('../models/user-models/Visit');
require('../models/user-models/User'); // for populate
const { sendVisitReminder } = require('../services/shared/email.service');
const { createNotification, templates: notiTemplates } = require('../services/shared/notification.service');

const DAY_MS = 24 * 60 * 60 * 1000;
const DUBAI_OFFSET_MS = 4 * 60 * 60 * 1000;

// Reminds (in-app alert + email) every confirmed booking that is tomorrow in Dubai, once. Moving a booking
// clears `reminderSent`, so the client is reminded of the new date with its latest start time.
async function runVisitReminders(now = Date.now()) {
  // visitDate is the calendar day at 00:00 UTC
  const tomorrow = Math.floor((now + DUBAI_OFFSET_MS) / DAY_MS) * DAY_MS + DAY_MS;
  const due = {
    visitDate: { $gte: new Date(tomorrow), $lt: new Date(tomorrow + DAY_MS) },
    reminderSent: { $ne: true },
    status: 'confirmed',
  };
  const ids = await Visit.find(due).distinct('_id');

  let sent = 0;
  for (const _id of ids) {
    try {
      // Claimed before sending, so two runs at once never remind twice and a just-cancelled booking is skipped
      const visit = await Visit.findOneAndUpdate({ ...due, _id }, { $set: { reminderSent: true } }, { new: true }).populate('userId');
      if (!visit?.userId) continue;

      const [alert, emailed] = await Promise.all([
        createNotification(notiTemplates.clientUpcomingReminder({ client: visit.userId, visit })),
        sendVisitReminder(visit.userId, visit).then(
          () => true,
          (err) => console.error(`[CRON ERROR] Reminder email failed for visit ${_id}:`, err.message)
        ),
      ]);
      if (alert || emailed) sent += 1;
      else await Visit.updateOne({ _id }, { $set: { reminderSent: false } }); // nothing went out: try again next run
    } catch (sendErr) {
      console.error(`[CRON ERROR] Failed sending reminder for visit ${_id}:`, sendErr.message);
    }
  }
  return { checked: ids.length, sent };
}

// Long-running server: in-process schedule. On Vercel the same job runs via vercel.json "crons"
// hitting GET /api/cron/visit-reminders (see server.js).
function setupReminderCron() {
  // Every day at 08:00 in Dubai
  cron.schedule('0 8 * * *', async () => {
    console.log('[CRON] Running day-before menu reminder check...');
    try {
      await runVisitReminders();
    } catch (err) {
      console.error('[CRON ERROR] Menu reminder job encountered an error:', err);
    }
  }, { timezone: 'Asia/Dubai' });

  console.log('[CRON] Day-before reminder cron job scheduled.');
}

module.exports = {
  setupReminderCron,
  runVisitReminders,
};
