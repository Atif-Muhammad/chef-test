/**
 * One-off: gives every dish on existing bookings its own servings (2-6), copied from the booking's
 * single portion number, gives bookings without one a booking number, and records the dish's current name. Safe to run again: only missing values are filled.
 *   node scripts/migrateDishServings.js          (dry run)
 *   node scripts/migrateDishServings.js --apply
 */
const mongoose = require('mongoose');
const env = require('../config/env');
const { newBookingNumber } = require('../utils/bookingNumber');

const apply = process.argv.includes('--apply');
const clamp = (n) => Math.min(6, Math.max(2, parseInt(n, 10) || 2));

(async () => {
  await mongoose.connect(env.MONGO_URI);
  const visits = mongoose.connection.db.collection('visits');
  const names = new Map(
    (await mongoose.connection.db.collection('dishes').find({}, { projection: { name: 1 } }).toArray()).map((d) => [String(d._id), d.name])
  );
  const cursor = visits.find({
    $or: [
      { bookingNumber: { $exists: false } },
      { dishes: { $elemMatch: { $or: [{ servings: { $exists: false } }, { dishName: { $in: [null, ''] } }] } } },
    ],
  });
  let changed = 0;
  for await (const v of cursor) {
    const servings = clamp(v.guests || (v.adults || 2) + (v.children || 0));
    const dishes = (v.dishes || []).map((d) => ({ ...d, servings: d.servings || servings, dishName: d.dishName || names.get(String(d.dishId)) || '' }));
    const bookingNumber = v.bookingNumber || (await newBookingNumber((n) => visits.findOne({ bookingNumber: n })));
    changed += 1;
    console.log(`${v._id}: ${dishes.length} dishes`);
    if (apply) await visits.updateOne({ _id: v._id }, { $set: { dishes, bookingNumber } });
  }
  console.log(`${changed} booking(s) ${apply ? 'updated' : 'would be updated (dry run, add --apply)'}.`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
